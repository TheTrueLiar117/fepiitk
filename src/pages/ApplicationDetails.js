import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { useNavigate, useParams } from "react-router-dom";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import DashboardNav from "../components/DashboardNav";
import Footer from "../components/Footer";
import { auth, db } from "../firebase";
import "../styles/projects.css";

const ApplicationDetails = () => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [application, setApplication] = useState(null);
  const [project, setProject] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [messageSending, setMessageSending] = useState(false);
  const [error, setError] = useState("");

  const isProfessor = role === "professor";

  const markMessagesRead = useCallback(
    async (appData) => {
      if (!role || !applicationId) return;

      const unreadField =
        role === "professor" ? "unreadForProfessor" : "unreadForStudent";

      if (!appData?.[unreadField]) return;

      await updateDoc(doc(db, "applications", applicationId), {
        [unreadField]: false,
      });
    },
    [applicationId, role]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }

      const userSnap = await getDoc(doc(db, "users", user.uid));
      const userData = userSnap.data();

      setUserProfile({ id: user.uid, ...userData });
      setRole(userData?.role);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!applicationId || !userProfile || !role) return undefined;

    const appRef = doc(db, "applications", applicationId);
    const unsubscribe = onSnapshot(
      appRef,
      async (snapshot) => {
        if (!snapshot.exists()) {
          setApplication(null);
          setProject(null);
          setError("Application not found.");
          return;
        }

        const appData = { id: snapshot.id, ...snapshot.data() };
        const isParticipant =
          appData.studentId === userProfile.id || appData.professorId === userProfile.id;

        if (!isParticipant) {
          setApplication(null);
          setProject(null);
          setError("You do not have access to this application.");
          return;
        }

        setApplication(appData);
        setError("");

        if (appData.projectId) {
          const projectSnap = await getDoc(doc(db, "projects", appData.projectId));
          setProject(projectSnap.exists() ? { id: projectSnap.id, ...projectSnap.data() } : null);
        }

        await markMessagesRead(appData);
      },
      (snapshotError) => {
        setError(snapshotError.message);
      }
    );

    return () => unsubscribe();
  }, [applicationId, userProfile, role, markMessagesRead]);

  useEffect(() => {
    if (!applicationId || !application) {
      setMessages([]);
      return undefined;
    }

    const messagesRef = collection(db, "applications", applicationId, "messages");
    const messagesQuery = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const nextMessages = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();

        return {
          id: docSnap.id,
          ...data,
          message: data.message || "",
        };
      });

      setMessages(nextMessages);
    });

    return () => unsubscribe();
  }, [applicationId, application]);

  const handleUpdateApplicationStatus = async (newStatus) => {
    if (!applicationId) return;

    try {
      await updateDoc(doc(db, "applications", applicationId), {
        status: newStatus,
      });
    } catch (statusError) {
      setError("Error updating application: " + statusError.message);
    }
  };

  const handleSendMessage = async () => {
    if (!applicationId || !messageText.trim() || !application || !userProfile) return;

    setMessageSending(true);
    setError("");

    try {
      const appRef = doc(db, "applications", applicationId);

      await addDoc(collection(db, "applications", applicationId, "messages"), {
        senderId: userProfile.id,
        senderRole: role,
        message: messageText.trim(),
        createdAt: serverTimestamp(),
      });

      await updateDoc(appRef, {
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: userProfile.id,
        lastMessageSenderRole: role,
        unreadForProfessor: role !== "professor",
        unreadForStudent: role !== "student",
      });

      setMessageText("");
    } catch (messageError) {
      setError("Failed to send message. Please try again.");
    } finally {
      setMessageSending(false);
    }
  };

  const renderMessageTime = (createdAt) => {
    if (!createdAt) return "";
    return new Date(createdAt.toDate?.() || createdAt).toLocaleString();
  };

  return (
    <div className="projects-container">
      <DashboardNav />
      <div className="projects-content application-page-content">
        <div className="application-page-header">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate("/dashboard/projects")}
          >
            Back to Projects
          </button>
          <div>
            <h1>Application Details</h1>
            {project && <p>{project.title}</p>}
          </div>
        </div>

        {loading ? (
          <div className="empty-state-panel">Loading application...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : application ? (
          <div className="application-detail-layout">
            <section className="application-detail-card">
              <div className="app-header">
                <div>
                  <h2>{application.studentName || "Student Application"}</h2>
                  <span className={`status-badge status-${application.status}`}>
                    {application.status}
                  </span>
                </div>

                {isProfessor && (
                  <select
                    value={application.status}
                    onChange={(e) => handleUpdateApplicationStatus(e.target.value)}
                    className="status-select"
                  >
                    <option value="applied">Applied</option>
                    <option value="shortlisted">Shortlisted</option>
                    <option value="selected">Selected</option>
                    <option value="rejected">Rejected</option>
                  </select>
                )}
              </div>

              <div className="project-meta application-detail-meta">
                <div>
                  <strong>Project:</strong>
                  {project?.title || application.projectId}
                </div>
                <div>
                  <strong>CPI:</strong>
                  {application.cpi || "Not specified"}
                </div>
                <div>
                  <strong>Experience:</strong>
                  {application.experience || "N/A"}
                </div>
                <div>
                  <strong>Applied On:</strong>
                  {renderMessageTime(application.createdAt) || "Not available"}
                </div>
              </div>

              {application.coverNote && (
                <div className="application-note">
                  <strong>Cover Note</strong>
                  <p>{application.coverNote}</p>
                </div>
              )}

              {application.resumeUrl && (
                <a
                  href={application.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-link application-resume-link"
                >
                  View Resume
                </a>
              )}
            </section>

            <section className="application-chat-card">
              <h2>Messages</h2>
              <div className="application-chat-list">
                {messages.length === 0 ? (
                  <p className="empty-state">No messages yet.</p>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`message-item ${message.senderRole}`}
                    >
                      <div className="message-sender">{message.senderRole}</div>
                      <div className="message-content">{message.message}</div>
                      <div className="message-time">
                        {renderMessageTime(message.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="message-input-section application-message-input">
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Type a message..."
                  className="form-textarea"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={messageSending}
                  className="btn-primary"
                >
                  {messageSending ? "Sending..." : "Send"}
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="empty-state-panel">Application not found.</div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default ApplicationDetails;
