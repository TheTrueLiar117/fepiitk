const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

// ---------------------------
// Firebase Initialization
// ---------------------------
if (!admin.apps.length) {
  try {
    const serviceAccountPath =
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      path.join(__dirname, "serviceAccountKey.json");

    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = require(serviceAccountPath);

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });

      console.log("Firebase initialized using service account.");
    } else {
      admin.initializeApp();
      console.log("Firebase initialized using default credentials.");
    }
  } catch (err) {
    console.error("Firebase initialization failed:", err);
    process.exit(1);
  }
}

const db = admin.firestore();

// ---------------------------
// Password Generator
// ---------------------------
function generatePassword() {
  return (
    Math.random().toString(36).slice(-8) +
    "A1!"
  );
}

// ---------------------------
// Main Function
// ---------------------------
async function main() {
  try {
    const csvPath = path.join(__dirname, "admin.csv");

    if (!fs.existsSync(csvPath)) {
      throw new Error("admin.csv not found.");
    }

    const content = fs.readFileSync(csvPath, "utf8");

    const lines = content
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "");

    if (lines.length < 2) {
      throw new Error("CSV contains no data rows.");
    }

    // ---------------------------
    // Parse Headers
    // ---------------------------
    const headers = lines[0]
      .split(",")
      .map((h) => h.trim().toLowerCase());

    const nameIdx = headers.indexOf("name");
    const emailIdx = headers.indexOf("email");
    const rollIdx = headers.indexOf("rollnumber");

    if (nameIdx === -1 || emailIdx === -1) {
      throw new Error(
        "CSV must contain name and email columns."
      );
    }

    const output = [
      "name,rollNumber,email,password,status",
    ];

    // ---------------------------
    // Process Each User
    // ---------------------------
    for (let i = 1; i < lines.length; i++) {
      try {
        const cols = lines[i]
          .split(",")
          .map((c) => c.trim());

        if (cols.length < headers.length) {
          console.log(`Skipping invalid row ${i + 1}`);
          continue;
        }

        const name = cols[nameIdx];
        const email = cols[emailIdx].toLowerCase();
        const rollNumber =
          rollIdx !== -1 ? cols[rollIdx] : "";

        if (!name || !email) {
          console.log(`Skipping incomplete row ${i + 1}`);
          continue;
        }

        let uid;
        let password = "";
        let status = "";

        // ---------------------------
        // Check Existing User
        // ---------------------------
        try {
          const existingUser =
            await admin.auth().getUserByEmail(email);

          uid = existingUser.uid;

          password = "[EXISTING ACCOUNT]";
          status = "existing";

          console.log(
            `Existing user found: ${email}`
          );
        } catch (err) {
          if (err.code !== "auth/user-not-found") {
            throw err;
          }

          // ---------------------------
          // Create New User
          // ---------------------------
          password = generatePassword();

          const newUser =
            await admin.auth().createUser({
              email,
              password,
              displayName: name,
              emailVerified: true,
            });

          uid = newUser.uid;
          status = "created";

          console.log(`Created user: ${email}`);
        }

        // ---------------------------
        // Set Custom Claims
        // ---------------------------
        await admin.auth().setCustomUserClaims(uid, {
          isAdmin: true,
        });

        console.log(
          `Custom claims set for ${email}`
        );

        // Optional verification
        const verifyUser =
          await admin.auth().getUser(uid);

        console.log(
          "Claims:",
          verifyUser.customClaims
        );

        // ---------------------------
        // Firestore Profile
        // ---------------------------
        const userRef = db.collection("users").doc(uid);

        const profileData = {
          fullName: name,
          email,
          role: "admin",
          roll: rollNumber || null,
          emailVerified: true,
          updatedAt:
            admin.firestore.FieldValue.serverTimestamp(),
        };

        const docSnap = await userRef.get();

        if (!docSnap.exists) {
          profileData.createdAt =
            admin.firestore.FieldValue.serverTimestamp();

          await userRef.set(profileData);
        } else {
          await userRef.update(profileData);
        }

        output.push(
          `${name},${rollNumber},${email},${password},${status}`
        );

      } catch (rowErr) {
        console.error(
          `Error processing row ${i + 1}:`,
          rowErr.message
        );
      }
    }

    // ---------------------------
    // Write Output CSV
    // ---------------------------
    const outputPath = path.join(
      __dirname,
      "admin_output.csv"
    );

    fs.writeFileSync(outputPath, output.join("\n"));

    console.log(
      "admin_output.csv generated successfully."
    );

  } catch (err) {
    console.error("Fatal Error:", err);
  }
}

main();