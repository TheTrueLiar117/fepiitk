import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import DashboardNav from "../components/DashboardNav";
import Footer from "../components/Footer";
import "../styles/projects.css";
import { auth, db } from "../firebase";
import { notifyApplicationSubmitted } from "../services/api";

const initialProjectForm = {
  title: "",
  description: "",
  requirements: "",
  compensation: "",
  location: "",
  timeCommitment: "",
  timeline: "",
  deadline: "",
  departments: "",
  openToAll: true,
  cpiRequirement: "",
  priorExperience: "",
  openings: "1",
  status: "open",
};

const initialApplyForm = {
  cpi: "",
  experience: "",
  coverNote: "",
  selectedResumeUrl: "",
};

const normalizeDepartment = (value) =>
  value.trim().replace(/\s{2,}/g, " ").toUpperCase();

const parseDepartments = (value) =>
  value
    .split(",")
    .map((item) => normalizeDepartment(item))
    .filter(Boolean);

const getDisplayName = (profile) =>
  profile?.fullName || profile?.name || profile?.email || "Unknown User";

const hasUnreadMessage = (application, role) =>
  role === "professor"
    ? Boolean(application?.unreadForProfessor)
    : Boolean(application?.unreadForStudent);

const Projects = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [projects, setProjects] = useState([]);
  const [applicationsByProject, setApplicationsByProject] = useState({});
  const [studentApplications, setStudentApplications] = useState([]);
  const [projectForm, setProjectForm] = useState(initialProjectForm);
  const [formError, setFormError] = useState("");
  const [savingProject, setSavingProject] = useState(false);
  const [activeApplyProjectId, setActiveApplyProjectId] = useState(null);
  const [applyForm, setApplyForm] = useState(initialApplyForm);
  const [applyError, setApplyError] = useState("");
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [selectedApplicationId, setSelectedApplicationId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [messageSending, setMessageSending] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [activeApplicationsProjectId, setActiveApplicationsProjectId] = useState(null);
  
  // Search and filter states
  const [professorSearch, setProfessorSearch] = useState("");
  const [professorStatusFilter, setProfessorStatusFilter] = useState("all");
  const [studentSearch, setStudentSearch] = useState("");

  const isProfessor = role === "professor";
  const isStudent = role === "student";

  const getProjectUnreadCount = (projectId) =>
    (applicationsByProject[projectId] || []).filter((app) =>
      hasUnreadMessage(app, role)
    ).length;

  const studentDepartments = useMemo(() => {
    if (!userProfile) return [];
    return [userProfile.department1, userProfile.department2]
      .filter(Boolean)
      .map((value) => normalizeDepartment(value));
  }, [userProfile]);

  const isEligibleForProject = (project) => {
    if (project.openToAll) return true;
    const projectDepartments = (project.departments || []).map((dept) =>
      normalizeDepartment(dept)
    );
    return projectDepartments.some((dept) => studentDepartments.includes(dept));
  };

  // Filter projects based on search and filters
  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesSearch =
        project.title.toLowerCase().includes(professorSearch.toLowerCase()) ||
        project.description.toLowerCase().includes(professorSearch.toLowerCase());
      const matchesStatus =
        professorStatusFilter === "all" || project.status === professorStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [projects, professorSearch, professorStatusFilter]);

  // Filter student projects
  const filteredStudentProjects = useMemo(() => {
    return projects.filter((project) => {
      if (!isEligibleForProject(project)) return false;
      // Admin Approval: only show approved projects
      const isApproved = project.publishingStatus === "approved";
      if (!isApproved) return false;

      const matchesSearch =
        project.title.toLowerCase().includes(studentSearch.toLowerCase()) ||
        project.description.toLowerCase().includes(studentSearch.toLowerCase());
      return matchesSearch;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, studentSearch]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }

      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);
      const userData = userSnap.data();

      setUserProfile({ id: user.uid, ...userData });
      setRole(userData?.role);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loadProjects = useCallback(async () => {
    if (!role || !userProfile) return;

    if (role === "professor") {
      const q = query(collection(db, "projects"), where("createdBy", "==", userProfile.id));
      const snapshot = await getDocs(q);
      setProjects(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    } else {
      const q = query(collection(db, "projects"), where("publishingStatus", "==", "approved"));
      const snapshot = await getDocs(q);
      setProjects(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    }
  }, [role, userProfile]);

  const loadApplications = useCallback(async () => {
    if (!role || !userProfile) return;

    if (role === "professor") {
      const appQuery = query(
        collection(db, "applications"),
        where("professorId", "==", userProfile.id)
      );
      const snapshot = await getDocs(appQuery);
      const grouped = {};
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (!grouped[data.projectId]) grouped[data.projectId] = [];
        grouped[data.projectId].push({ id: doc.id, ...data });
      });
      setApplicationsByProject(grouped);
    } else {
      const appQuery = query(
        collection(db, "applications"),
        where("studentId", "==", userProfile.id)
      );
      const snapshot = await getDocs(appQuery);
      setStudentApplications(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
      );
    }
  }, [role, userProfile]);

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadProjects(), loadApplications()]);
    } catch (err) {
      console.error("Refresh error: ", err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!userProfile) return;
    loadProjects();
    loadApplications();
  }, [userProfile, loadProjects, loadApplications]);

  // Real-time messages listener
  useEffect(() => {
    if (!selectedApplicationId || !userProfile) {
      setMessages([]);
      return;
    }

    const messagesRef = collection(
      db,
      "applications",
      selectedApplicationId,
      "messages"
    );
    const q = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const app = await getDoc(doc(db, "applications", selectedApplicationId));
      if (!app.exists()) {
        setMessages([]);
        return;
      }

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
  }, [selectedApplicationId, userProfile]);

  // Close message overlay with Esc key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && selectedApplicationId) {
        setSelectedApplicationId(null);
      }
      if (e.key === "Escape" && activeApplicationsProjectId) {
        setActiveApplicationsProjectId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedApplicationId, activeApplicationsProjectId]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!projectForm.title.trim()) {
      setFormError("Project title is required");
      return;
    }

    setSavingProject(true);

    try {
      const depts = projectForm.openToAll
        ? []
        : parseDepartments(projectForm.departments);

      await addDoc(collection(db, "projects"), {
        createdBy: userProfile.id,
        createdByName: getDisplayName(userProfile),
        title: projectForm.title,
        description: projectForm.description,
        requirements: projectForm.requirements,
        compensation: projectForm.compensation,
        location: projectForm.location,
        timeCommitment: projectForm.timeCommitment,
        timeline: projectForm.timeline,
        deadline: projectForm.deadline || null,
        departments: depts,
        openToAll: projectForm.openToAll,
        cpiRequirement: projectForm.cpiRequirement
          ? parseFloat(projectForm.cpiRequirement)
          : null,
        priorExperience: projectForm.priorExperience,
        openings: parseInt(projectForm.openings),
        status: projectForm.status,
        publishingStatus: "pending",
        createdAt: serverTimestamp(),
      });

      setProjectForm(initialProjectForm);
      setShowProjectForm(false);
      await loadProjects();
    } catch (error) {
      setFormError("Error creating project: " + error.message);
    } finally {
      setSavingProject(false);
    }
  };

  const handleUpdateProjectStatus = async (projectId, newStatus) => {
    try {
      await updateDoc(doc(db, "projects", projectId), {
        status: newStatus,
      });
      await loadProjects();
    } catch (error) {
      setFormError("Error updating project: " + error.message);
    }
  };

  const handleApplyToProject = async (e) => {
    e.preventDefault();
    if (!activeApplyProjectId) return;

    const project = projects.find((p) => p.id === activeApplyProjectId);
    if (!project) return;

    const cpi = parseFloat(applyForm.cpi);
    if (project.cpiRequirement && cpi < project.cpiRequirement) {
      setApplyError(
        `Your CPI (${cpi}) is below the requirement (${project.cpiRequirement})`
      );
      return;
    }

    if (!applyForm.selectedResumeUrl) {
      setApplyError("Please select a resume from your profile");
      return;
    }

    setApplySubmitting(true);
    setApplyError("");

    try {
      const resumeUrl = applyForm.selectedResumeUrl;

      const existingApp = await getDocs(
        query(
          collection(db, "applications"),
          where("studentId", "==", userProfile.id),
          where("projectId", "==", activeApplyProjectId)
        )
      );

      if (existingApp.docs.length > 0) {
        setApplyError("You have already applied to this project");
        setApplySubmitting(false);
        return;
      }

      const applicationRef = await addDoc(collection(db, "applications"), {
        projectId: activeApplyProjectId,
        professorId: project.createdBy,
        studentId: userProfile.id,
        studentName: getDisplayName(userProfile),
        cpi: cpi,
        experience: applyForm.experience,
        coverNote: applyForm.coverNote,
        resumeUrl: resumeUrl,
        status: "applied",
        createdAt: serverTimestamp(),
      });

      const token = await auth.currentUser.getIdToken();
      await notifyApplicationSubmitted(token, {
        applicationId: applicationRef.id,
        origin: window.location.origin,
      });

      setApplyForm(initialApplyForm);
      setActiveApplyProjectId(null);
      await loadApplications();
    } catch (error) {
      setApplyError("Error submitting application: " + error.message);
    } finally {
      setApplySubmitting(false);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedApplicationId || !messageText.trim() || !userProfile) return;

    setMessageSending(true);

    try {
      const appRef = doc(db, "applications", selectedApplicationId);

      await addDoc(
        collection(db, "applications", selectedApplicationId, "messages"),
        {
          senderId: userProfile.id,
          senderRole: role,
          message: messageText.trim(),
          createdAt: serverTimestamp(),
        }
      );

      await updateDoc(appRef, {
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: userProfile.id,
        lastMessageSenderRole: role,
        unreadForProfessor: role !== "professor",
        unreadForStudent: role !== "student",
      });

      setMessageText("");
      await loadApplications();
    } catch (error) {
      console.error("Error sending message:", error);
      setFormError("Failed to send message. Please try again.");
    } finally {
      setMessageSending(false);
    }
  };

  const renderProjectMeta = (project) => (
    <div className="project-meta">
      <div>
        <strong>Compensation:</strong> {project.compensation || "Not specified"}
      </div>
      <div>
        <strong>Location:</strong> {project.location || "Not specified"}
      </div>
      <div>
        <strong>Time Commitment:</strong>{" "}
        {project.timeCommitment || "Not specified"}
      </div>
      <div>
        <strong>Timeline:</strong> {project.timeline || "Not specified"}
      </div>
      {project.deadline && (
        <div>
          <strong>Deadline:</strong> {new Date(project.deadline).toLocaleDateString()}
        </div>
      )}
      <div>
        <strong>Openings:</strong> {project.openings || 1}
      </div>
      <div>
        <strong>Departments:</strong>{" "}
        {project.openToAll
          ? "Open to all"
          : (project.departments || []).join(", ") || "Not specified"}
      </div>
      <div>
        <strong>CPI Requirement:</strong>{" "}
        {project.cpiRequirement ?? "Not specified"}
      </div>
      <div>
        <strong>Prior Experience:</strong>{" "}
        {project.priorExperience || "Not required"}
      </div>
    </div>
  );

  if (loading) return <div className="container">Loading...</div>;

  // Render messaging overlay
  const renderMessagingOverlay = () => {
    if (!selectedApplicationId) return null;

    return (
      <div className="messages-overlay">
        <div className="messages-panel">
          <button
            onClick={() => setSelectedApplicationId(null)}
            className="messages-close-btn"
            title="Close chat (Esc)"
          >
            ✕
          </button>
          <h3>Messages</h3>
          <div className="messages-list">
            {messages.length === 0 ? (
              <p className="empty-state">No messages yet.</p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`message-item ${message.senderRole}`}
                >
                  <div className="message-sender">
                    {message.senderRole}
                  </div>
                  <div className="message-content">
                    {message.message}
                  </div>
                  <div className="message-time">
                    {message.createdAt
                      ? new Date(
                          message.createdAt.toDate?.() ||
                            message.createdAt
                        ).toLocaleString()
                      : ""}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="message-input-section">
            <textarea
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Type a message..."
              className="form-textarea"
            />
            <button
              onClick={handleSendMessage}
              disabled={messageSending}
              className="btn-primary"
            >
              {messageSending ? "Sending..." : "Send"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderApplicationsOverlay = () => {
    if (!activeApplicationsProjectId) return null;

    const project = projects.find((item) => item.id === activeApplicationsProjectId);
    const apps = applicationsByProject[activeApplicationsProjectId] || [];

    return (
      <div className="applications-overlay">
        <div className="applications-overlay-panel">
          <div className="applications-overlay-header">
            <div>
              <h3>Applications</h3>
              <p>{project?.title || "Selected Project"} - {apps.length} total</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveApplicationsProjectId(null)}
              className="messages-close-btn"
              title="Close applications (Esc)"
            >
              ✕
            </button>
          </div>

          <div className="applications-overlay-list">
            {apps.length === 0 ? (
              <p className="empty-state">No applications yet.</p>
            ) : (
              apps.map((app) => (
                <div key={app.id} className="application-card">
                  <div className="app-header">
                    <div>
                      <h4>{app.studentName}</h4>
                      {hasUnreadMessage(app, role) && (
                        <span className="message-alert">New message</span>
                      )}
                    </div>
                    <span className={`status-badge status-${app.status}`}>
                      {app.status}
                    </span>
                  </div>

                  <div className="app-meta">
                    <div>
                      <strong>CPI:</strong> {app.cpi}
                    </div>
                    <div>
                      <strong>Experience:</strong> {app.experience || "N/A"}
                    </div>
                  </div>

                  <div className="application-actions">
                    {app.resumeUrl && (
                      <a
                        href={app.resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-link"
                      >
                        View Resume
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(`/dashboard/applications/${app.id}`)}
                      className="btn-primary"
                    >
                      View Application
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  if (isProfessor) {
    return (
      <div className="projects-container">
        <DashboardNav />
        <div className="projects-content">
          <div className="projects-header">
            <h1>Project Management</h1>
            <button 
              onClick={handleRefresh} 
              className="btn-refresh-dashboard" 
              disabled={refreshing}
            >
              <span className={refreshing ? "spinner-icon" : ""}>↻</span> {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="projects-layout">
            {/* Left Column: Projects List */}
            <div className="projects-column">
              <div className="search-filter-section">
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={professorSearch}
                  onChange={(e) => setProfessorSearch(e.target.value)}
                  className="search-input"
                />
                <select
                  value={professorStatusFilter}
                  onChange={(e) => setProfessorStatusFilter(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Status</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              {!showProjectForm ? (
                <button
                  onClick={() => setShowProjectForm(true)}
                  className="btn-primary"
                >
                  Create New Project
                </button>
              ) : (
                <form onSubmit={handleCreateProject} className="project-form">
                  <h3>Create Project</h3>
                  {formError && <div className="error-message">{formError}</div>}

                  <input
                    type="text"
                    placeholder="Project Title"
                    value={projectForm.title}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, title: e.target.value })
                    }
                    className="form-input"
                  />

                  <textarea
                    placeholder="Description"
                    value={projectForm.description}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        description: e.target.value,
                      })
                    }
                    className="form-textarea"
                  />

                  <textarea
                    placeholder="Requirements"
                    value={projectForm.requirements}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        requirements: e.target.value,
                      })
                    }
                    className="form-textarea"
                  />

                  <input
                    type="text"
                    placeholder="Compensation"
                    value={projectForm.compensation}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        compensation: e.target.value,
                      })
                    }
                    className="form-input"
                  />

                  <input
                    type="text"
                    placeholder="Location"
                    value={projectForm.location}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, location: e.target.value })
                    }
                    className="form-input"
                  />

                  <input
                    type="text"
                    placeholder="Time Commitment (e.g., 20 hrs/week)"
                    value={projectForm.timeCommitment}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        timeCommitment: e.target.value,
                      })
                    }
                    className="form-input"
                  />

                  <input
                    type="text"
                    placeholder="Timeline (e.g., 3 months)"
                    value={projectForm.timeline}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, timeline: e.target.value })
                    }
                    className="form-input"
                  />

                  <label className="form-label">
                    Deadline (Optional):
                    <input
                      type="date"
                      value={projectForm.deadline}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          deadline: e.target.value,
                        })
                      }
                      className="form-input"
                    />
                  </label>

                  <input
                    type="number"
                    placeholder="CPI Requirement (optional)"
                    step="0.01"
                    value={projectForm.cpiRequirement}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        cpiRequirement: e.target.value,
                      })
                    }
                    className="form-input"
                  />

                  <input
                    type="text"
                    placeholder="Prior Experience Required (optional)"
                    value={projectForm.priorExperience}
                    onChange={(e) =>
                      setProjectForm({
                        ...projectForm,
                        priorExperience: e.target.value,
                      })
                    }
                    className="form-input"
                  />

                  <input
                    type="number"
                    placeholder="Number of Openings"
                    value={projectForm.openings}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, openings: e.target.value })
                    }
                    className="form-input"
                  />

                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={projectForm.openToAll}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          openToAll: e.target.checked,
                        })
                      }
                    />
                    Open to all departments
                  </label>

                  {!projectForm.openToAll && (
                    <input
                      type="text"
                      placeholder="Departments (comma-separated)"
                      value={projectForm.departments}
                      onChange={(e) =>
                        setProjectForm({
                          ...projectForm,
                          departments: e.target.value,
                        })
                      }
                      className="form-input"
                    />
                  )}

                  <div className="form-buttons">
                    <button type="submit" className="btn-primary" disabled={savingProject}>
                      {savingProject ? "Saving..." : "Create Project"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProjectForm(false);
                        setProjectForm(initialProjectForm);
                        setFormError("");
                      }}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="projects-list">
                {filteredProjects.map((project) => (
                  (() => {
                    const unreadCount = getProjectUnreadCount(project.id);

                    return (
                      <div
                        key={project.id}
                        className={`project-card ${
                          selectedProjectId === project.id ? "selected" : ""
                        }`}
                    onClick={() => {
                      setSelectedProjectId(project.id);
                      setSelectedApplicationId(null);
                      setActiveApplicationsProjectId(null);
                    }}
                      >
                        <div className="project-card-header">
                          <h3>{project.title}</h3>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <span className={`status-badge status-${project.status}`}>
                              {project.status}
                            </span>
                            <span className={`status-badge status-${project.publishingStatus || "pending"}`}>
                              Admin: {project.publishingStatus || "pending"}
                            </span>
                          </div>
                        </div>
                        <p className="project-description">{project.description}</p>
                        <div className="project-stats">
                          <span>
                            Applications:{" "}
                            {(applicationsByProject[project.id] || []).length}
                          </span>
                          <span>Openings: {project.openings}</span>
                          {unreadCount > 0 && (
                            <span className="message-alert">
                              {unreadCount} new message{unreadCount > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ))}
              </div>
            </div>

            {/* Right Column: Details and Messages */}
            <div className="details-column">
              {selectedProjectId ? (
                (() => {
                  const project = projects.find((p) => p.id === selectedProjectId);
                  const apps = applicationsByProject[project.id] || [];

                  return (
                    <div className="project-details-panel">
                      <h2>{project.title}</h2>
                      {renderProjectMeta(project)}

                      <div className="project-controls">
                        <button
                          onClick={() =>
                            handleUpdateProjectStatus(
                              project.id,
                              project.status === "open" ? "closed" : "open"
                            )
                          }
                          className={`btn-${
                            project.status === "open" ? "danger" : "success"
                          }`}
                        >
                          {project.status === "open" ? "Close Project" : "Reopen Project"}
                        </button>
                        {project.deadline && (
                          <button
                            onClick={() => {
                              const newDeadline = prompt("Enter new deadline (YYYY-MM-DD):");
                              if (newDeadline) {
                                updateDoc(doc(db, "projects", project.id), {
                                  deadline: newDeadline,
                                }).then(() => loadProjects());
                              }
                            }}
                            className="btn-secondary"
                          >
                            Extend Deadline
                          </button>
                        )}
                      </div>

                      <div className="applications-summary">
                        <div>
                          <h3>Applications ({apps.length})</h3>
                          <p>
                            Open the application overlay to review candidates,
                            resumes, and message alerts.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveApplicationsProjectId(project.id)}
                          className="btn-primary"
                        >
                          View Applications
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="empty-state-panel">
                  <p>Select a project to view details</p>
                </div>
              )}
            </div>
          </div>
        </div>
        {renderMessagingOverlay()}
        {renderApplicationsOverlay()}
        <Footer />
      </div>
    );
  }

  if (isStudent) {
    return (
      <div className="projects-container">
        <DashboardNav />
        <div className="projects-content">
          <div className="projects-header">
            <h1>Available Projects</h1>
            <button 
              onClick={handleRefresh} 
              className="btn-refresh-dashboard" 
              disabled={refreshing}
            >
              <span className={refreshing ? "spinner-icon" : ""}>↻</span> {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="projects-layout">
            {/* Left Column: Projects List */}
            <div className="projects-column">
              <div className="search-filter-section">
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="search-input"
                />
              </div>

              <div className="projects-list">
                {filteredStudentProjects.map((project) => (
                  <div
                    key={project.id}
                    className={`project-card ${
                      selectedProjectId === project.id ? "selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedProjectId(project.id);
                      setActiveApplyProjectId(null);
                      setSelectedApplicationId(null);
                    }}
                  >
                    <div className="project-card-header">
                      <h3>{project.title}</h3>
                      <span className={`status-badge status-${project.status}`}>
                        {project.status}
                      </span>
                    </div>
                    <p className="project-description">{project.description}</p>
                    <div className="project-meta-mini">
                      <span>{project.compensation || "TBD"}</span>
                      <span>{project.location || "TBD"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Project Details and Application */}
            <div className="details-column">
              {selectedProjectId ? (
                (() => {
                  const project = projects.find((p) => p.id === selectedProjectId);
                  const myApp = studentApplications.find(
                    (a) => a.projectId === project.id
                  );

                  return (
                    <div className="project-details-panel">
                      <h2>{project.title}</h2>
                      <p>
                        <strong>Posted by:</strong> {project.createdByName}
                      </p>
                      {renderProjectMeta(project)}

                      {!myApp ? (
                        activeApplyProjectId === project.id ? (
                          <form onSubmit={handleApplyToProject} className="apply-form">
                            <h3>Apply for Project</h3>
                            {applyError && (
                              <div className="error-message">{applyError}</div>
                            )}

                            <input
                              type="number"
                              placeholder="Your CPI"
                              step="0.01"
                              value={applyForm.cpi}
                              onChange={(e) =>
                                setApplyForm({ ...applyForm, cpi: e.target.value })
                              }
                              className="form-input"
                              required
                            />

                            <textarea
                              placeholder="Relevant Experience"
                              value={applyForm.experience}
                              onChange={(e) =>
                                setApplyForm({
                                  ...applyForm,
                                  experience: e.target.value,
                                })
                              }
                              className="form-textarea"
                            />

                            <textarea
                              placeholder="Cover Note"
                              value={applyForm.coverNote}
                              onChange={(e) =>
                                setApplyForm({
                                  ...applyForm,
                                  coverNote: e.target.value,
                                })
                              }
                              className="form-textarea"
                            />

                            {(() => {
                              const totalResumes = userProfile.resumes || [];
                              const approvedResumes = totalResumes.filter(
                                (r) => r.approvalStatus === "approved"
                              );

                              if (totalResumes.length === 0) {
                                return (
                                  <div className="no-resumes-warning" style={{ margin: "14px 0", padding: "12px", background: "#fff5f5", border: "1px solid #ffcccc", borderRadius: "6px", color: "#cc0000", fontSize: "13px" }}>
                                    <p style={{ margin: "0 0 8px 0" }}>You haven't uploaded any resumes to your profile yet.</p>
                                    <button
                                      type="button"
                                      onClick={() => navigate("/dashboard/profile")}
                                      className="btn-secondary"
                                      style={{ padding: "6px 12px", fontSize: "12px" }}
                                    >
                                      Go to Profile to Upload Resume
                                    </button>
                                  </div>
                                );
                              }

                              if (approvedResumes.length === 0) {
                                return (
                                  <div className="no-resumes-warning" style={{ margin: "14px 0", padding: "12px", background: "#fffbf0", border: "1px solid #ffe6a3", borderRadius: "6px", color: "#b37400", fontSize: "13px" }}>
                                    <p style={{ margin: "0 0 8px 0" }}>Your uploaded resumes are pending admin approval. You can apply once they are approved.</p>
                                    <button
                                      type="button"
                                      onClick={() => navigate("/dashboard/profile")}
                                      className="btn-secondary"
                                      style={{ padding: "6px 12px", fontSize: "12px" }}
                                    >
                                      Check Resume Status in Profile
                                    </button>
                                  </div>
                                );
                              }

                              return (
                                <label className="form-label">
                                  Select Resume:
                                  <select
                                    value={applyForm.selectedResumeUrl}
                                    onChange={(e) =>
                                      setApplyForm({
                                        ...applyForm,
                                        selectedResumeUrl: e.target.value,
                                      })
                                    }
                                    className="form-input"
                                    required
                                  >
                                    <option value="">-- Select a Resume --</option>
                                    {approvedResumes.map((r, idx) => (
                                      <option key={idx} value={r.url}>
                                        {r.name}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            })()}

                            <div className="form-buttons">
                              <button
                                type="submit"
                                className="btn-primary"
                                disabled={applySubmitting}
                              >
                                {applySubmitting ? "Submitting..." : "Submit Application"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveApplyProjectId(null);
                                  setApplyForm(initialApplyForm);
                                  setApplyError("");
                                }}
                                className="btn-secondary"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <button
                            onClick={() => {
                              setActiveApplyProjectId(project.id);
                              const approvedResumes = (userProfile.resumes || []).filter(
                                (r) => r.approvalStatus === "approved"
                              );
                              const defaultResume = approvedResumes[0]?.url || "";
                              setApplyForm({
                                ...initialApplyForm,
                                selectedResumeUrl: defaultResume,
                              });
                            }}
                            className="btn-primary"
                          >
                            Apply for Project
                          </button>
                        )
                      ) : (
                        <div className="application-status">
                          <h3>Your Application</h3>
                          <div className="status-display">
                            <strong>Status:</strong>{" "}
                            <span
                              className={`status-badge status-${myApp.status}`}
                            >
                              {myApp.status}
                            </span>
                          </div>
                          {myApp.coverNote && (
                            <div>
                              <strong>Your Cover Note:</strong>
                              <p>{myApp.coverNote}</p>
                            </div>
                          )}

                          <button
                            onClick={() =>
                              navigate(`/dashboard/applications/${myApp.id}`)
                            }
                            className="btn-primary"
                          >
                            View Application
                          </button>
                          {hasUnreadMessage(myApp, role) && (
                            <span className="message-alert application-message-alert">
                              New message received
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="empty-state-panel">
                  <p>Select a project to view details and apply</p>
                </div>
              )}
            </div>
          </div>
        </div>
        {renderMessagingOverlay()}
        <Footer />
      </div>
    );
  }

  return <div className="container">Loading...</div>;
};

export default Projects;
