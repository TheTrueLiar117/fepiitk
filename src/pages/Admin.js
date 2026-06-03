import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import DashboardNav from "../components/DashboardNav";
import Footer from "../components/Footer";
import { auth, db } from "../firebase";
import "../styles/admin.css";

const Admin = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [checkingRole, setCheckingRole] = useState(true);
  const [activeTab, setActiveTab] = useState("projects"); // "projects" | "resumes"
  
  // Lists
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);

  // Filters
  const [projectFilter, setProjectFilter] = useState("pending"); // "all" | "pending" | "approved" | "rejected"
  const [resumeFilter, setResumeFilter] = useState("pending"); // "all" | "pending" | "approved" | "rejected"
  const [projectSearch, setProjectSearch] = useState("");
  const [resumeSearch, setResumeSearch] = useState("");

  // Status & Error
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProjects = useCallback(async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "projects"));
      const projectsList = querySnapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      setProjects(projectsList);
    } catch (err) {
      console.error("Error loading projects: ", err);
      setError("Failed to load projects: " + err.message);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "users"));
      const usersList = querySnapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      setUsers(usersList);
    } catch (err) {
      console.error("Error loading users: ", err);
      setError("Failed to load user profiles: " + err.message);
    }
  }, []);

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError("");
    setSuccess("");
    try {
      await Promise.all([loadProjects(), loadUsers()]);
      setSuccess("Dashboard data refreshed successfully.");
    } catch (err) {
      console.error("Refresh error: ", err);
      setError("Failed to refresh dashboard: " + err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const verifyRole = useCallback(async (currentUser) => {
    try {
      setCheckingRole(true);
      const tokenResult = await currentUser.getIdTokenResult();
      const isAdmin = tokenResult.claims.isAdmin === true;

      if (!isAdmin) {
        // Log out immediately if not admin
        await signOut(auth);
        navigate("/admin/login");
        return;
      }

      // If verified admin, load details
      await Promise.all([loadProjects(), loadUsers()]);
    } catch (err) {
      console.error("Error verifying admin role:", err);
      setError("Authorization verification error: " + err.message);
    } finally {
      setCheckingRole(false);
      setLoading(false);
    }
  }, [loadProjects, loadUsers, navigate]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        navigate("/admin/login");
        return;
      }
      await verifyRole(currentUser);
    });

    return () => unsubscribe();
  }, [verifyRole, navigate]);

  const handleUpdateProjectStatus = async (projectId, newStatus) => {
    setError("");
    setSuccess("");
    try {
      const projectRef = doc(db, "projects", projectId);
      await updateDoc(projectRef, {
        publishingStatus: newStatus,
      });
      setSuccess(`Project ${newStatus} successfully.`);
      await loadProjects();
    } catch (err) {
      console.error("Failed to update project status:", err);
      setError("Failed to update project status: " + err.message);
    }
  };

  const handleUpdateResumeStatus = async (studentId, resumeUrl, newStatus) => {
    setError("");
    setSuccess("");
    try {
      const studentRef = doc(db, "users", studentId);
      const studentSnap = await getDoc(studentRef);
      if (!studentSnap.exists()) {
        setError("Student not found.");
        return;
      }

      const studentData = studentSnap.data();
      const currentResumes = studentData.resumes || [];

      const updatedResumes = currentResumes.map((resume) => {
        if (resume.url === resumeUrl) {
          return {
            ...resume,
            approvalStatus: newStatus,
          };
        }
        return resume;
      });

      await updateDoc(studentRef, { resumes: updatedResumes });
      setSuccess(`Resume status updated to ${newStatus} successfully.`);
      await loadUsers();
    } catch (err) {
      console.error("Failed to update resume status:", err);
      setError("Failed to update resume status: " + err.message);
    }
  };

  // Filter Logic
  const filteredProjects = projects.filter((proj) => {
    const status = proj.publishingStatus || "approved"; // existing projects are considered approved
    const matchesStatus = projectFilter === "all" || status === projectFilter;
    const searchLower = projectSearch.toLowerCase();
    const matchesSearch =
      proj.title.toLowerCase().includes(searchLower) ||
      (proj.createdByName || "").toLowerCase().includes(searchLower);
    return matchesStatus && matchesSearch;
  });

  const students = users.filter((u) => u.role === "student");

  const getProfessorDept = (professorId) => {
    const prof = users.find((u) => u.id === professorId);
    if (!prof) return "N/A";
    const dept1 = prof.department1;
    const dept2 = prof.department2;
    if (dept1 && dept2) {
      return `${dept1}, ${dept2}`;
    }
    return dept1 || dept2 || "N/A";
  };

  // Extract all resumes with student meta
  const resumesList = [];
  students.forEach((student) => {
    const currentResumes = student.resumes || [];
    currentResumes.forEach((res) => {
      let deptStr = "N/A";
      if (student.department1 && student.department2) {
        deptStr = `${student.department1}, ${student.department2}`;
      } else {
        deptStr = student.department1 || student.department2 || "N/A";
      }
      resumesList.push({
        ...res,
        studentId: student.id,
        studentName: student.fullName || student.name || "Unknown Student",
        studentRoll: student.roll || "N/A",
        studentDept: deptStr,
      });
    });
  });

  const filteredResumes = resumesList.filter((resume) => {
    const status = resume.approvalStatus || "approved"; // existing resumes considered approved
    const matchesStatus = resumeFilter === "all" || status === resumeFilter;
    const searchLower = resumeSearch.toLowerCase();
    const matchesSearch =
      resume.studentName.toLowerCase().includes(searchLower) ||
      (resume.studentRoll || "").toLowerCase().includes(searchLower);
    return matchesStatus && matchesSearch;
  });

  if (loading || checkingRole) {
    return <div className="admin-loading-container">Verifying credentials...</div>;
  }

  return (
    <div className="admin-container">
      <DashboardNav />
      <main className="admin-content">
        <header className="admin-header">
          <div>
            <p className="admin-kicker">CONTROL PANEL</p>
            <h1>System Administrator</h1>
            <p>Approve or reject projects and student resumes.</p>
          </div>
          <button 
            onClick={handleRefresh} 
            className="btn-refresh-dashboard" 
            disabled={refreshing}
          >
            <span className={refreshing ? "spinner-icon" : ""}>↻</span> {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </header>

        {error && <div className="admin-message-alert admin-error">{error}</div>}
        {success && <div className="admin-message-alert admin-success">{success}</div>}

        <div className="admin-tabs">
          <button
            className={`admin-tab-btn ${activeTab === "projects" ? "active" : ""}`}
            onClick={() => setActiveTab("projects")}
          >
            Manage Projects ({projects.length})
          </button>
          <button
            className={`admin-tab-btn ${activeTab === "resumes" ? "active" : ""}`}
            onClick={() => setActiveTab("resumes")}
          >
            Manage Resumes ({resumesList.length})
          </button>
        </div>

        {/* Tab 1: PROJECTS */}
        {activeTab === "projects" && (
          <section className="admin-section">
            <div className="admin-section-header">
              <h2>Professor Projects</h2>
              <div className="admin-header-actions">
                <input
                  type="text"
                  placeholder="Search by project or professor..."
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  className="admin-search-input"
                />
                <div className="admin-filters">
                  <button
                    className={projectFilter === "pending" ? "active" : ""}
                    onClick={() => setProjectFilter("pending")}
                  >
                    Pending
                  </button>
                  <button
                    className={projectFilter === "approved" ? "active" : ""}
                    onClick={() => setProjectFilter("approved")}
                  >
                    Approved
                  </button>
                  <button
                    className={projectFilter === "rejected" ? "active" : ""}
                    onClick={() => setProjectFilter("rejected")}
                  >
                    Rejected
                  </button>
                  <button
                    className={projectFilter === "all" ? "active" : ""}
                    onClick={() => setProjectFilter("all")}
                  >
                    All
                  </button>
                </div>
              </div>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="admin-empty-state">No projects found for the selected status.</div>
            ) : (
              <div className="admin-grid">
                {filteredProjects.map((proj) => {
                  const status = proj.publishingStatus || "approved";
                  return (
                    <div key={proj.id} className="admin-card">
                      <div className="admin-card-header">
                        <h3>{proj.title}</h3>
                        <span className={`admin-badge badge-${status}`}>
                          {status}
                        </span>
                      </div>
                      
                      <div className="admin-card-meta">
                        <div><strong>Professor:</strong> {proj.createdByName || "N/A"}</div>
                        <div><strong>Department:</strong> {getProfessorDept(proj.createdBy)}</div>
                        <div><strong>Compensation:</strong> {proj.compensation || "N/A"}</div>
                        <div><strong>Location:</strong> {proj.location || "N/A"}</div>
                        <div><strong>Commitment:</strong> {proj.timeCommitment || "N/A"}</div>
                        {proj.deadline && (
                          <div><strong>Deadline:</strong> {new Date(proj.deadline).toLocaleDateString()}</div>
                        )}
                      </div>

                      <div className="admin-card-body">
                        <strong>Description:</strong>
                        <p>{proj.description}</p>
                        {proj.requirements && (
                          <>
                            <strong>Requirements:</strong>
                            <p>{proj.requirements}</p>
                          </>
                        )}
                      </div>

                      <div className="admin-card-actions">
                        {status !== "approved" && (
                          <button
                            onClick={() => handleUpdateProjectStatus(proj.id, "approved")}
                            className="admin-btn-action admin-btn-approve"
                          >
                            Approve Publishing
                          </button>
                        )}
                        {status !== "rejected" && (
                          <button
                            onClick={() => handleUpdateProjectStatus(proj.id, "rejected")}
                            className="admin-btn-action admin-btn-reject"
                          >
                            Reject Publishing
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: RESUMES */}
        {activeTab === "resumes" && (
          <section className="admin-section">
            <div className="admin-section-header">
              <h2>Student Resumes</h2>
              <div className="admin-header-actions">
                <input
                  type="text"
                  placeholder="Search by student name or roll..."
                  value={resumeSearch}
                  onChange={(e) => setResumeSearch(e.target.value)}
                  className="admin-search-input"
                />
                <div className="admin-filters">
                  <button
                    className={resumeFilter === "pending" ? "active" : ""}
                    onClick={() => setResumeFilter("pending")}
                  >
                    Pending
                  </button>
                  <button
                    className={resumeFilter === "approved" ? "active" : ""}
                    onClick={() => setResumeFilter("approved")}
                  >
                    Approved
                  </button>
                  <button
                    className={resumeFilter === "rejected" ? "active" : ""}
                    onClick={() => setResumeFilter("rejected")}
                  >
                    Rejected
                  </button>
                  <button
                    className={resumeFilter === "all" ? "active" : ""}
                    onClick={() => setResumeFilter("all")}
                  >
                    All
                  </button>
                </div>
              </div>
            </div>

            {filteredResumes.length === 0 ? (
              <div className="admin-empty-state">No resumes found for the selected status.</div>
            ) : (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Resume Name</th>
                      <th>Student</th>
                      <th>Roll Number</th>
                      <th>Department</th>
                      <th>Upload Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResumes.map((resume, idx) => {
                      const status = resume.approvalStatus || "approved";
                      return (
                        <tr key={idx}>
                          <td>
                            <div className="resume-name-col">
                              <span className="file-emoji">📄</span>
                              <span>{resume.name}</span>
                            </div>
                          </td>
                          <td><strong>{resume.studentName}</strong></td>
                          <td>{resume.studentRoll}</td>
                          <td>{resume.studentDept}</td>
                          <td>{resume.uploadedAt ? new Date(resume.uploadedAt).toLocaleDateString() : "N/A"}</td>
                          <td>
                            <span className={`admin-badge badge-${status}`}>
                              {status}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <a
                                href={resume.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="admin-link-view"
                              >
                                View PDF
                              </a>
                              {status !== "approved" && (
                                <button
                                  onClick={() => handleUpdateResumeStatus(resume.studentId, resume.url, "approved")}
                                  className="admin-table-btn btn-table-approve"
                                >
                                  Approve
                                </button>
                              )}
                              {status !== "rejected" && (
                                <button
                                  onClick={() => handleUpdateResumeStatus(resume.studentId, resume.url, "rejected")}
                                  className="admin-table-btn btn-table-reject"
                                >
                                  Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Admin;
