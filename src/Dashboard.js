import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";

const API_BASE = "http://localhost:5001/api";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function Dashboard() {
  const [metadata, setMetadata] = useState({ branches: [], semesters: [] });
  const [branch, setBranch] = useState("");
  const [sem, setSem] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectContent, setSubjectContent] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteForm, setNoteForm] = useState({ title: "", content: "" });
  const [question, setQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [qaSources, setQaSources] = useState([]);
  const [notificationPermission, setNotificationPermission] = useState(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const [reminderForm, setReminderForm] = useState({
    title: "",
    day: "Monday",
    time: "09:00"
  });
  const nav = useNavigate();

  const token = localStorage.getItem("token");
  const headers = useMemo(() => ({ authorization: token }), [token]);

  const fetchMetadata = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/study/metadata`, { headers });
      setMetadata(res.data);
      if (res.data.branches?.length > 0) {
        setBranch((prev) => prev || res.data.branches[0]);
      }
      if (res.data.semesters?.length > 0) {
        setSem((prev) => prev || String(res.data.semesters[0]));
      }
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 400) {
        localStorage.removeItem("token");
        nav("/");
      }
    }
  }, [headers, nav]);

  const fetchSubjects = useCallback(async () => {
    if (!branch || !sem) return;

    try {
      const res = await axios.get(`${API_BASE}/study/subjects`, {
        headers,
        params: { branch, sem }
      });

      setSubjects(res.data);

      if (res.data.length === 0) {
        setSubjectCode("");
        setSubjectContent(null);
      } else {
        setSubjectCode((prev) => prev || res.data[0].code);
      }
    } catch {
      setSubjects([]);
      setSubjectCode("");
      setSubjectContent(null);
    }
  }, [branch, sem, headers]);

  const fetchSubjectContent = useCallback(async () => {
    if (!branch || !sem || !subjectCode) return;

    try {
      const res = await axios.get(`${API_BASE}/study/subject-content`, {
        headers,
        params: { branch, sem, code: subjectCode }
      });

      setSubjectContent(res.data);
    } catch {
      setSubjectContent(null);
    }
  }, [branch, sem, subjectCode, headers]);

  const fetchReminders = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/reminders`, { headers });
      setReminders(res.data);
    } catch {
      setReminders([]);
    }
  }, [headers]);

  const fetchNotes = useCallback(async () => {
    if (!branch || !sem || !subjectCode) {
      setNotes([]);
      return;
    }

    try {
      const res = await axios.get(`${API_BASE}/notes`, {
        headers,
        params: { branch, sem, subjectCode }
      });
      setNotes(res.data);
    } catch {
      setNotes([]);
    }
  }, [branch, sem, subjectCode, headers]);

  useEffect(() => {
    if (!token) {
      nav("/");
      return;
    }
    fetchMetadata();
    fetchReminders();
  }, [fetchMetadata, fetchReminders, token, nav]);

  useEffect(() => {
    setSubjectCode("");
  }, [branch, sem]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  useEffect(() => {
    fetchSubjectContent();
  }, [fetchSubjectContent]);

  useEffect(() => {
    fetchNotes();
    setQaAnswer("");
    setQaSources([]);
  }, [fetchNotes]);

  useEffect(() => {
    if (notificationPermission !== "granted") return;

    const checkAndNotify = () => {
      const now = new Date();
      const today = DAYS[now.getDay() === 0 ? 6 : now.getDay() - 1];
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const currentTime = `${hh}:${mm}`;
      const dateKey = now.toISOString().slice(0, 10);

      reminders.forEach((reminder) => {
        const firedKey = `studybuddy-notified-${dateKey}-${reminder._id}-${currentTime}`;
        if (reminder.day === today && reminder.time === currentTime && !localStorage.getItem(firedKey)) {
          new Notification(`Reminder: ${reminder.title}`, {
            body: `${reminder.subjectCode} - ${reminder.subjectName} at ${reminder.time}`
          });
          localStorage.setItem(firedKey, "1");
        }
      });
    };

    checkAndNotify();
    const timer = setInterval(checkAndNotify, 30000);
    return () => clearInterval(timer);
  }, [reminders, notificationPermission]);

  const addReminder = async () => {
    if (!branch || !sem || !subjectCode || !reminderForm.title.trim()) {
      alert("Select branch, semester, subject and add reminder title");
      return;
    }

    const selectedSubject = subjects.find((s) => s.code === subjectCode);
    if (!selectedSubject) {
      alert("Please select a valid subject");
      return;
    }

    try {
      await axios.post(
        `${API_BASE}/reminders`,
        {
          title: reminderForm.title.trim(),
          day: reminderForm.day,
          time: reminderForm.time,
          branch,
          sem: Number(sem),
          subjectCode,
          subjectName: selectedSubject.name
        },
        { headers }
      );
    } catch (err) {
      alert(err?.response?.data?.message || "Could not add reminder");
      return;
    }

    setReminderForm((prev) => ({ ...prev, title: "" }));
    fetchReminders();
  };

  const addNote = async () => {
    if (!branch || !sem || !subjectCode || !noteForm.title.trim() || !noteForm.content.trim()) {
      alert("Select branch/semester/subject and enter note title + content");
      return;
    }

    const selectedSubject = subjects.find((s) => s.code === subjectCode);
    if (!selectedSubject) {
      alert("Please select a valid subject");
      return;
    }

    try {
      await axios.post(
        `${API_BASE}/notes`,
        {
          branch,
          sem: Number(sem),
          subjectCode,
          subjectName: selectedSubject.name,
          title: noteForm.title.trim(),
          content: noteForm.content.trim()
        },
        { headers }
      );
    } catch (err) {
      alert(err?.response?.data?.message || "Could not add note");
      return;
    }

    setNoteForm({ title: "", content: "" });
    fetchNotes();
  };

  const deleteNote = async (id) => {
    try {
      await axios.delete(`${API_BASE}/notes/${id}`, { headers });
      fetchNotes();
    } catch (err) {
      alert(err?.response?.data?.message || "Could not delete note");
    }
  };

  const askQuestion = async () => {
    if (!question.trim()) {
      alert("Type a question first");
      return;
    }

    try {
      const res = await axios.post(
        `${API_BASE}/notes/ask`,
        {
          question: question.trim(),
          branch,
          sem: Number(sem),
          subjectCode
        },
        { headers }
      );
      setQaAnswer(res.data.answer || "");
      setQaSources(res.data.sources || []);
    } catch (err) {
      alert(err?.response?.data?.message || "Could not get answer from notes");
    }
  };

  const deleteReminder = async (id) => {
    try {
      await axios.delete(`${API_BASE}/reminders/${id}`, {
        headers
      });
    } catch (err) {
      alert(err?.response?.data?.message || "Could not delete reminder");
      return;
    }
    fetchReminders();
  };

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      alert("Browser notifications are not supported in this browser");
      return;
    }

    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);

    if (permission !== "granted") {
      alert("Please allow notifications to receive timetable reminders");
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    nav("/");
  };

  return (
    <div className="dashboard">
      <div className="top-bar">
        <h1>Study Buddy Dashboard</h1>
        <button className="logout-btn" onClick={logout}>Logout</button>
      </div>

      <div className="selection-panel">
        <h2>VTU Syllabus Selection</h2>
        <div className="selection-grid">
          <select value={branch} onChange={(e) => setBranch(e.target.value)}>
            {metadata.branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select value={sem} onChange={(e) => setSem(e.target.value)}>
            {metadata.semesters.map((s) => (
              <option key={s} value={String(s)}>Semester {s}</option>
            ))}
          </select>

          <select value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)}>
            {subjects.map((s) => (
              <option key={s.code} value={s.code}>{s.code} - {s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {subjectContent && (
        <div className="content-panel">
          <h2>{subjectContent.code} - {subjectContent.name}</h2>

          <div className="content-columns">
            <div className="content-card">
              <h3>Syllabus Units</h3>
              <ul>
                {subjectContent.syllabusTopics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </div>

            <div className="content-card">
              <h3>Old Question Papers</h3>
              <ul>
                {subjectContent.oldPapers.map((paper) => (
                  <li key={paper.title}>
                    <a href={paper.url} target="_blank" rel="noreferrer" download>{paper.title}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="content-card">
              <h3>Model Papers</h3>
              <ul>
                {subjectContent.modelPapers.map((paper) => (
                  <li key={paper.title}>
                    <a href={paper.url} target="_blank" rel="noreferrer" download>{paper.title}</a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="content-card module-card">
              <h3>Module-wise Notes</h3>
              {subjectContent.moduleNotes?.map((module) => (
                <div key={module.module} className="module-block">
                  <p><strong>{module.module}</strong>: {module.topic}</p>
                  <ul>
                    {module.notesLinks.map((link) => (
                      <li key={link.title}>
                        <a href={link.url} target="_blank" rel="noreferrer" download>{link.title}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="reminder-panel">
        <h2>Remember Timetable</h2>
        <div className="notification-row">
          <p>Notification status: <strong>{notificationPermission}</strong></p>
          <button onClick={enableNotifications}>Enable Notifications</button>
        </div>

        <div className="reminder-form">
          <input
            placeholder="Reminder title"
            value={reminderForm.title}
            onChange={(e) => setReminderForm((prev) => ({ ...prev, title: e.target.value }))}
          />

          <select
            value={reminderForm.day}
            onChange={(e) => setReminderForm((prev) => ({ ...prev, day: e.target.value }))}
          >
            {DAYS.map((day) => (
              <option key={day} value={day}>{day}</option>
            ))}
          </select>

          <input
            type="time"
            value={reminderForm.time}
            onChange={(e) => setReminderForm((prev) => ({ ...prev, time: e.target.value }))}
          />

          <button onClick={addReminder}>Add Reminder</button>
        </div>

        <div className="reminder-list">
          {reminders.map((reminder) => (
            <div className="reminder-card" key={reminder._id}>
              <p><strong>{reminder.title}</strong></p>
              <p>{reminder.day} at {reminder.time}</p>
              <p>{reminder.branch} Sem {reminder.sem}</p>
              <p>{reminder.subjectCode} - {reminder.subjectName}</p>
              <button onClick={() => deleteReminder(reminder._id)}>Delete</button>
            </div>
          ))}
        </div>
      </div>

      <div className="notes-panel">
        <h2>Ask Questions From Your Notes</h2>
        <p className="notes-help">
          Choose branch, semester and subject above, then ask. Answers are generated from saved notes and built-in module notes for that subject. No PDF upload required.
        </p>

        <div className="note-form">
          <input
            placeholder="Note title"
            value={noteForm.title}
            onChange={(e) => setNoteForm((prev) => ({ ...prev, title: e.target.value }))}
          />
          <textarea
            placeholder="Write your notes here. Include definitions, formulas, key points, and examples."
            value={noteForm.content}
            onChange={(e) => setNoteForm((prev) => ({ ...prev, content: e.target.value }))}
          />
          <button onClick={addNote}>Save Note</button>
        </div>

        <div className="qa-box">
          <input
            placeholder="Ask question from saved notes"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button onClick={askQuestion}>Ask</button>
        </div>

        {qaAnswer && (
          <div className="answer-box">
            <h3>Answer From Notes</h3>
            <p>{qaAnswer}</p>
            {qaSources.length > 0 && (
              <ul>
                {qaSources.map((source) => (
                  <li key={source.id}>{source.subjectCode} - {source.title}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="note-list">
          {notes.map((note) => (
            <div className="note-card" key={note._id}>
              <h4>{note.title}</h4>
              <p>{note.content}</p>
              <button onClick={() => deleteNote(note._id)}>Delete Note</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}