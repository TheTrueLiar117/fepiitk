import { useEffect, useState, useCallback } from "react";
import { auth, db } from "../firebase";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import Footer from "../components/Footer";
// import Navbar from "../components/Navbar";
import "../styles/dashboard.css";
import DashboardNav from "../components/DashboardNav";

const Dashboard = () => {
  const [greeting, setGreeting] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  const [events, setEvents] = useState({
    upcoming: [],
    today: [],
    past: [],
  });

  const [openSections, setOpenSections] = useState({
    today: true,
    upcoming: false,
    past: false,
  });

  /* ======================================
     GREETING
  ====================================== */

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  };

  /* ======================================
     FETCH EVENTS
  ====================================== */

  const fetchEvents = useCallback(async () => {
    const snapshot = await getDocs(collection(db, "events"));

    const upcoming = [];
    const today = [];
    const past = [];

    // const now = new Date();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(todayStart.getDate() - 1);

    const yesterdayEnd = new Date(todayEnd);
    yesterdayEnd.setDate(todayEnd.getDate() - 1);

    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(todayStart.getDate() + 1);

    const tomorrowEnd = new Date(todayEnd);
    tomorrowEnd.setDate(todayEnd.getDate() + 1);

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data.date) return;

      const eventDateTime = data.date.toDate();

      const eventItem = {
        id: docSnap.id,
        ...data,
      };

      if (eventDateTime >= yesterdayStart && eventDateTime <= yesterdayEnd) {
        past.push(eventItem);
      } else if (eventDateTime >= todayStart && eventDateTime <= todayEnd) {
        today.push(eventItem);
      } else if (
        eventDateTime >= tomorrowStart &&
        eventDateTime <= tomorrowEnd
      ) {
        upcoming.push(eventItem);
      }
    });

    past.sort((a, b) => a.date.toDate() - b.date.toDate());
    today.sort((a, b) => a.date.toDate() - b.date.toDate());
    upcoming.sort((a, b) => a.date.toDate() - b.date.toDate());

    setEvents({ upcoming, today, past });
  }, []);

  /* ======================================
     INIT
  ====================================== */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) return;

      try {
        setLoading(true);
        setGreeting(getGreeting());

        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        if (snapshot.exists()) {
          setName(snapshot.data().fullName);
        }

        await fetchEvents();
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [fetchEvents]);

  /* ======================================
     TOGGLE
  ====================================== */

  const toggleSection = (key) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  /* ======================================
     SECTION RENDER
  ====================================== */

  const renderSection = (title, key, list) => {
    const isOpen = openSections[key];

    return (
      <div className="events-section">
        <div className="events-header" onClick={() => toggleSection(key)}>
          <h4>{title}</h4>
          <div className={`toggle-icon ${isOpen ? "open" : ""}`}>
            {isOpen ? "−" : "+"}
          </div>
        </div>

        {isOpen && (
          <>
            {list.length === 0 ? (
              <p className="event-empty">No events.</p>
            ) : (
              list.map((event) => (
                <div key={event.id} className="event-card">
                  <div className="event-name">{event.event}</div>

                  <div className="event-meta">
                    {event.date.toDate().toLocaleDateString("en-IN")} •{" "}
                    {event.time}
                  </div>

                  {event.venue && (
                    <div className="event-venue">{event.venue}</div>
                  )}
                </div>
              ))
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="layout-container">
      <DashboardNav />
      <div className="dashboard-wrapper">
        {loading ? (
          <div className="dashboard-loading">Loading dashboard...</div>
        ) : (
          <div className="dashboard-content">
            <h3 className="dashboard-greeting">
              {greeting} {name}
            </h3>

            <div className="events-container">
              <h3 className="events-title">Events</h3>

              {renderSection("Today", "today", events.today)}
              {renderSection("Tomorrow", "upcoming", events.upcoming)}
              {renderSection("Yesterday", "past", events.past)}
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default Dashboard;
