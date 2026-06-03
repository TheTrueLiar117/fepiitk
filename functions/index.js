const functions = require("firebase-functions");
const admin = require("firebase-admin");
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");

const serviceAccountPath = path.join(__dirname, "serviceAccountKey.json");
if (fs.existsSync(serviceAccountPath)) {
  const serviceAccount = require(serviceAccountPath);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: "fep-iitk.firebasestorage.app",
  });
} else {
  admin.initializeApp({
  storageBucket: "fep-iitk.appspot.com"
});
}

const db = admin.firestore();
const bucket = admin.storage().bucket();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// const SMTP_USERNAME = "-- IGNORE --";
// const SMTP_PASSWORD = "-- IGNORE --";
const SMTP_USERNAME = functions.config().smtp.user;
const SMTP_PASSWORD = functions.config().smtp.pass;

const transporter = nodemailer.createTransport({
  host: `-- IGNORE --`,
  port: 587,
  secure: false,
  auth: {
    user: SMTP_USERNAME,
    pass: SMTP_PASSWORD,
  },
  pool: true, // ✅ enables connection pooling
  maxConnections: 2, // ✅ avoids connection spikes
  maxMessages: 100, // ✅ limits per connection
  rateLimit: 14, // ✅ max messages per second (or minute, depending on SMTP support)
});

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const verifyAuthToken = async (req) => {
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer (.+)$/);

  if (!match) {
    throw new Error("Missing authorization token");
  }

  return admin.auth().verifyIdToken(match[1]);
};

const commitBatch = async (batchState) => {
  if (batchState.count === 0) return;

  await batchState.batch.commit();
  batchState.batch = db.batch();
  batchState.count = 0;
};

const queueDelete = async (batchState, ref) => {
  batchState.batch.delete(ref);
  batchState.count += 1;

  if (batchState.count >= 450) {
    await commitBatch(batchState);
  }
};

const deleteMessagesForApplication = async (applicationRef, batchState) => {
  const messagesSnapshot = await applicationRef.collection("messages").get();

  for (const messageDoc of messagesSnapshot.docs) {
    await queueDelete(batchState, messageDoc.ref);
  }
};

const deleteStorageFileFromUrl = async (fileUrl) => {
  if (!fileUrl) return;

  try {
    const parsedUrl = new URL(fileUrl);
    const match = parsedUrl.pathname.match(/\/o\/([^?]+)/);
    if (!match) return;

    const filePath = decodeURIComponent(match[1]);
    await bucket.file(filePath).delete({ ignoreNotFound: true });
  } catch (error) {
    console.error("Failed to delete storage file:", error.message);
  }
};

const collectSnapshotDocs = async (querySnapshot, docsByPath) => {
  querySnapshot.docs.forEach((docSnap) => {
    docsByPath.set(docSnap.ref.path, docSnap);
  });
};

const hashCode = (code) => crypto.createHash("sha256").update(code).digest("hex");
const STUDENT_EMAIL_DOMAIN = "iitk.ac.in";
const ALLOWED_INSTITUTE_DOMAIN_LABELS = new Set(["edu", "ac", "int"]);
const MBA_DEPARTMENT = "MBA";
const STUDENT_DEPARTMENTS = new Set([
  "Aerospace Engineering",
  "Chemical Engineering",
  "Chemistry",
  "Civil Engineering",
  "Cognitive Science",
  "Computer Science and Engineering",
  "Design",
  "Earth Sciences",
  "Economics",
  "Electrical Engineering",
  "Industrial Management and Engineering",
  "Materials Science & Engineering",
  "Mechanical Engineering",
  "Mathematics and Statistics",
  "Physics",
  "Statistics and Data Sciences",
  "Sustainable Energy Engineering",
]);

const getEmailDomain = (email = "") => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const parts = normalizedEmail.split("@");

  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return "";
  }

  return parts[1];
};

const isAllowedInstituteDomain = (domain) => {
  if (!domain) return false;

  return domain
    .split(".")
    .some((label) => ALLOWED_INSTITUTE_DOMAIN_LABELS.has(label));
};

const validateSignupEmail = (email, role) => {
  const domain = getEmailDomain(email);

  if (!["student", "professor"].includes(role)) {
    return "Please select a valid role.";
  }

  if (role === "student") {
    return domain === STUDENT_EMAIL_DOMAIN
      ? null
      : "Students must sign up only with an @iitk.ac.in email address.";
  }

  return isAllowedInstituteDomain(domain)
    ? null
    : "Please sign up with an institute email containing .edu, .ac, or .int after @.";
};

const normalizeStudentDepartments = (programme, department1, department2) => {
  const normalizedDepartment1 = String(department1 || "").trim();
  const normalizedDepartment2 = String(department2 || "").trim();

  if (programme === "MBA") {
    return {
      department1: MBA_DEPARTMENT,
      department2: normalizedDepartment2,
      error: normalizedDepartment2 && !STUDENT_DEPARTMENTS.has(normalizedDepartment2)
        ? "Please select a valid Department 2."
        : null,
    };
  }

  if (!STUDENT_DEPARTMENTS.has(normalizedDepartment1)) {
    return {
      department1: normalizedDepartment1,
      department2: normalizedDepartment2,
      error: "Please select a valid Department 1.",
    };
  }

  if (!normalizedDepartment2) {
    return {
      department1: normalizedDepartment1,
      department2: null,
      error: null,
    };
  }

  const isValidDepartment2 =
    STUDENT_DEPARTMENTS.has(normalizedDepartment2) ||
    (programme === "Dual Degree" && normalizedDepartment2 === MBA_DEPARTMENT);

  return {
    department1: normalizedDepartment1,
    department2: normalizedDepartment2,
    error: isValidDepartment2 ? null : "Please select a valid Department 2.",
  };
};

app.post("/signup", async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      role,
      institute,
      roll,
      programme,
      department1,
      department2,
      interest,
      phone,
    } = req.body;

    const normalizedEmail = String(email || "").trim().toLowerCase();
    const emailError = validateSignupEmail(normalizedEmail, role);

    if (emailError) {
      return res.status(400).json({ error: emailError });
    }

    const studentDepartments =
      role === "student"
        ? normalizeStudentDepartments(programme, department1, department2)
        : null;

    if (studentDepartments?.error) {
      return res.status(400).json({ error: studentDepartments.error });
    }

    const user = await admin.auth().createUser({
      email: normalizedEmail,
      password,
      emailVerified: false,
    });

    await db
      .collection("users")
      .doc(user.uid)
      .set({
        fullName,
        email: normalizedEmail,
        role,
        institute: institute || null,
        roll: roll || null,
        programme: programme || null,
        department1: studentDepartments?.department1 || department1,
        department2: studentDepartments ? studentDepartments.department2 : department2,
        interest,
        phone: phone || null,
        emailVerified: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    const otp = generateOtp();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

    await db
      .collection("emailOtps")
      .doc(normalizedEmail)
      .set({
        otpHash,
        expiresAt: Date.now() + 10 * 60 * 1000,
        resendAllowedAt: Date.now() + 60 * 1000,
      });

    await transporter.sendMail({
      from: "Foreign Exposure Programme <fep@eciitk.com>",
      to: normalizedEmail,
      subject: "Email Verification OTP",
      text: `Your OTP is ${otp}. It expires in 10 minutes.`,
    });

    res.json({ status: "otp_sent" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/verify-otp", async (req, res) => {
  const { email, otp } = req.body;

  const otpRef = db.collection("emailOtps").doc(email);
  const doc = await otpRef.get();

  if (!doc.exists) {
    return res.status(400).json({ error: "No OTP found" });
  }

  const data = doc.data();

  if (Date.now() > data.expiresAt) {
    return res.status(400).json({ error: "OTP expired" });
  }

  if (data.attempts >= 5) {
    return res.status(400).json({ error: "Too many attempts" });
  }

  const hash = crypto.createHash("sha256").update(otp).digest("hex");

  if (hash !== data.otpHash) {
    await otpRef.update({
      attempts: (data.attempts || 0) + 1,
    });
    return res.status(400).json({ error: "Invalid OTP" });
  }

  const user = await admin.auth().getUserByEmail(email);

  await admin.auth().updateUser(user.uid, {
    emailVerified: true,
  });

  await db.collection("users").doc(user.uid).update({
    emailVerified: true,
  });

  await otpRef.delete();

  return res.json({ status: "verified" });
});

app.post("/login-check-email", async (req, res) => {
  const { email } = req.body;

  try {
    const user = await admin.auth().getUserByEmail(email);

    if (!user.emailVerified) {
      return res.json({ status: "unverified" });
    }

    return res.json({ status: "verified" });
  } catch {
    return res.json({ status: "not_found" });
  }
});

app.post("/resend-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email required" });
    }

    const otpRef = db.collection("emailOtps").doc(email);
    const otpDoc = await otpRef.get();

    if (!otpDoc.exists) {
      return res.status(400).json({ error: "No OTP request found" });
    }

    const data = otpDoc.data();

    // 🔒 Resend throttle check (60 seconds)
    if (Date.now() < data.resendAllowedAt) {
      return res.status(429).json({
        error: "Please wait before resending OTP",
      });
    }

    // Generate new OTP
    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();

    const otpHash = crypto.createHash("sha256").update(newOtp).digest("hex");

    await otpRef.set({
      otpHash,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 min expiry
      resendAllowedAt: Date.now() + 60 * 1000, // 60 sec throttle
      attempts: 0,
    });

    // Send Email
    await transporter.sendMail({
      from: "Foreign Exposure Programme <fep@eciitk.com>",
      to: email,
      subject: "New OTP | Email Verification",
      text: `Your new OTP is ${newOtp}. It expires in 10 minutes.`,
    });

    return res.json({ status: "resent" });
  } catch (err) {
    return res.status(400).json({ error: "Failed to resend OTP" });
  }
});

app.post("/notify-application", async (req, res) => {
  try {
    const decodedToken = await verifyAuthToken(req);
    const { applicationId, origin } = req.body;

    if (!applicationId) {
      return res.status(400).json({ error: "Application ID is required" });
    }

    const applicationRef = db.collection("applications").doc(applicationId);
    const applicationDoc = await applicationRef.get();

    if (!applicationDoc.exists) {
      return res.status(404).json({ error: "Application not found" });
    }

    const application = applicationDoc.data();

    if (application.studentId !== decodedToken.uid) {
      return res.status(403).json({ error: "Not allowed to notify this application" });
    }

    if (application.notificationEmailSent) {
      return res.json({ status: "already_sent" });
    }

    const [projectDoc, professorDoc, studentDoc] = await Promise.all([
      db.collection("projects").doc(application.projectId).get(),
      db.collection("users").doc(application.professorId).get(),
      db.collection("users").doc(application.studentId).get(),
    ]);

    const project = projectDoc.exists ? projectDoc.data() : {};
    const professor = professorDoc.exists ? professorDoc.data() : {};
    const student = studentDoc.exists ? studentDoc.data() : {};
    const professorEmail = professor.email;

    if (!professorEmail) {
      return res.status(400).json({ error: "Professor email not found" });
    }

    const appOrigin = origin || "https://fep-iitk.web.app";
    const applicationLink = `${appOrigin}/dashboard/applications/${applicationId}`;
    const studentName = application.studentName || student.fullName || "A student";
    const projectTitle = project.title || "your project";

    await transporter.sendMail({
      from: "Foreign Exposure Programme <fep@eciitk.com>",
      to: professorEmail,
      subject: `New Application Received | ${projectTitle}`,
      text: [
        `Dear ${professor.fullName || "Professor"},`,
        "",
        `A new application has been submitted for ${projectTitle}.`,
        "",
        `Student: ${studentName}`,
        `Email: ${student.email || "Not available"}`,
        `CPI: ${application.cpi || "Not specified"}`,
        `Experience: ${application.experience || "N/A"}`,
        `Cover Note: ${application.coverNote || "N/A"}`,
        application.resumeUrl ? `Resume: ${application.resumeUrl}` : "Resume: Not uploaded",
        "",
        "View the application after logging in:",
        applicationLink,
        "",
        "Foreign Exposure Programme",
      ].join("\n"),
      html: `
        <p>Dear ${professor.fullName || "Professor"},</p>
        <p>A new application has been submitted for <strong>${projectTitle}</strong>.</p>
        <ul>
          <li><strong>Student:</strong> ${studentName}</li>
          <li><strong>Email:</strong> ${student.email || "Not available"}</li>
          <li><strong>CPI:</strong> ${application.cpi || "Not specified"}</li>
          <li><strong>Experience:</strong> ${application.experience || "N/A"}</li>
          <li><strong>Cover Note:</strong> ${application.coverNote || "N/A"}</li>
          <li><strong>Resume:</strong> ${
            application.resumeUrl
              ? `<a href="${application.resumeUrl}">View resume</a>`
              : "Not uploaded"
          }</li>
        </ul>
        <p>
          <a href="${applicationLink}">View application</a>
          <br />
          This link is accessible only after logging in with the professor account linked to this application.
        </p>
        <p>Foreign Exposure Programme</p>
      `,
    });

    await applicationRef.update({
      notificationEmailSent: true,
      notificationEmailSentAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.json({ status: "sent" });
  } catch (error) {
    console.error("Application notification failed:", error);
    return res.status(400).json({
      error: error.message || "Failed to send application notification",
    });
  }
});

app.post("/request-delete-code", async (req, res) => {
  try {
    const decodedToken = await verifyAuthToken(req);
    const uid = decodedToken.uid;
    const userRecord = await admin.auth().getUser(uid);
    const email = userRecord.email;

    if (!email) {
      return res.status(400).json({ error: "No email found for this account" });
    }

    const codeRef = db.collection("accountDeletionCodes").doc(uid);
    const codeDoc = await codeRef.get();
    const existingCode = codeDoc.exists ? codeDoc.data() : null;

    if (existingCode?.resendAllowedAt && Date.now() < existingCode.resendAllowedAt) {
      return res.status(429).json({
        error: "Please wait before requesting another deletion code",
      });
    }

    const code = generateOtp();

    await codeRef.set({
      codeHash: hashCode(code),
      email,
      expiresAt: Date.now() + 10 * 60 * 1000,
      resendAllowedAt: Date.now() + 60 * 1000,
      attempts: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await transporter.sendMail({
      from: "Foreign Exposure Programme <fep@eciitk.com>",
      to: email,
      subject: "Account Deletion Code | FEP IITK",
      text: `Your account deletion code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
    });

    return res.json({ status: "sent" });
  } catch (error) {
    console.error("Delete code request failed:", error);
    return res.status(400).json({
      error: error.message || "Failed to send deletion code",
    });
  }
});

app.post("/delete-account", async (req, res) => {
  try {
    const decodedToken = await verifyAuthToken(req);
    const uid = decodedToken.uid;
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({ error: "Deletion code is required" });
    }

    const codeRef = db.collection("accountDeletionCodes").doc(uid);
    const codeDoc = await codeRef.get();

    if (!codeDoc.exists) {
      return res.status(400).json({ error: "Please request a deletion code first" });
    }

    const codeData = codeDoc.data();

    if (Date.now() > codeData.expiresAt) {
      await codeRef.delete();
      return res.status(400).json({ error: "Deletion code expired" });
    }

    if ((codeData.attempts || 0) >= 5) {
      return res.status(400).json({ error: "Too many deletion code attempts" });
    }

    if (hashCode(code) !== codeData.codeHash) {
      await codeRef.update({
        attempts: (codeData.attempts || 0) + 1,
      });
      return res.status(400).json({ error: "Invalid deletion code" });
    }

    const userRef = db.collection("users").doc(uid);
    const userDoc = await userRef.get();
    const userData = userDoc.exists ? userDoc.data() : {};

    const projectDocsByPath = new Map();
    const applicationDocsByPath = new Map();

    await collectSnapshotDocs(
      await db.collection("projects").where("createdBy", "==", uid).get(),
      projectDocsByPath
    );

    await collectSnapshotDocs(
      await db.collection("applications").where("studentId", "==", uid).get(),
      applicationDocsByPath
    );

    await collectSnapshotDocs(
      await db.collection("applications").where("professorId", "==", uid).get(),
      applicationDocsByPath
    );

    const projectIds = new Set(
      Array.from(projectDocsByPath.values()).map((projectDoc) => projectDoc.id)
    );

    const allApplicationsSnapshot = await db.collection("applications").get();
    allApplicationsSnapshot.docs.forEach((applicationDoc) => {
      if (projectIds.has(applicationDoc.data().projectId)) {
        applicationDocsByPath.set(applicationDoc.ref.path, applicationDoc);
      }
    });

    const batchState = {
      batch: db.batch(),
      count: 0,
    };

    for (const applicationDoc of applicationDocsByPath.values()) {
      await deleteMessagesForApplication(applicationDoc.ref, batchState);
      await deleteStorageFileFromUrl(applicationDoc.data().resumeUrl);
      await queueDelete(batchState, applicationDoc.ref);
    }

    for (const projectDoc of projectDocsByPath.values()) {
      await queueDelete(batchState, projectDoc.ref);
    }

    if (userData.email) {
      await queueDelete(batchState, db.collection("emailOtps").doc(userData.email));
    }

    await queueDelete(batchState, codeRef);
    await queueDelete(batchState, userRef);
    await commitBatch(batchState);

    await bucket.deleteFiles({
      prefix: `resumes/${uid}/`,
      force: true,
    });

    await admin.auth().deleteUser(uid);

    return res.json({
      status: "deleted",
      deletedProjects: projectDocsByPath.size,
      deletedApplications: applicationDocsByPath.size,
    });
  } catch (error) {
    console.error("Delete account failed:", error);
    return res.status(400).json({
      error: error.message || "Failed to delete account",
    });
  }
});

app.post("/admin-login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "Email and password are required",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    const apiKey = "AIzaSyA5cp01KIJOCnQP3NcZA2IfZhdQKQHSjbU";

    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          returnSecureToken: true,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(401).json({
        error: "Invalid admin credentials",
      });
    }

    const uid = data.localId;

    const userRecord = await admin
      .auth()
      .getUser(uid);

    // Disabled account check
    if (userRecord.disabled) {
      return res.status(403).json({
        error: "Account disabled",
      });
    }

    // Email verification check
    if (!userRecord.emailVerified) {
      return res.status(403).json({
        error: "Email not verified",
      });
    }

    // Admin claim check
    if (
      !userRecord.customClaims ||
      userRecord.customClaims.isAdmin !== true
    ) {
      return res.status(403).json({
        error:
          "Access denied. Admin privileges required.",
      });
    }

    // Create Firebase Custom Token
    const customToken =
      await admin.auth().createCustomToken(uid);

    return res.json({
      success: true,
      customToken,
    });

  } catch (error) {
    console.error("Admin login error:", error);

    return res.status(500).json({
      error: "Internal server error",
    });
  }
});

exports.api = functions.https.onRequest(app);
