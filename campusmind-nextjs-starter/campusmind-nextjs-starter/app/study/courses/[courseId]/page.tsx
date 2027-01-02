
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  GraduationCap,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "../../../../lib/supabase/client";

type Course = {
  id: string;
  course_code: string;
  course_title: string;
  lecturer: string | null;
  credit_unit: number | null;
  semester: string | null;
};

type TopicStatus = "not_started" | "in_progress" | "completed";

type Topic = {
  id: string;
  course_id: string;
  topic_title: string;
  description: string | null;
  status: TopicStatus;
  created_at: string;
};

const statusLabels: Record<TopicStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
};

export default function CourseTopicsPage() {
  const params = useParams();
  const courseId = params.courseId as string;

  const [supabase] = useState(() => createClient());

  const [course, setCourse] = useState<Course | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [topicTitle, setTopicTitle] = useState("");
  const [description, setDescription] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadCourseData() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          window.location.href = "/login";
          return;
        }

        const courseResponse = await fetch("/api/study/courses");
        const courseResult = await courseResponse.json();

        if (!courseResponse.ok) {
          throw new Error(
            courseResult.error || "Could not load your courses."
          );
        }

        const selectedCourse = (courseResult.courses || []).find(
          (item: Course) => item.id === courseId
        );

        if (!selectedCourse) {
          throw new Error("Course not found.");
        }

        const topicResponse = await fetch(
          `/api/study/courses/${courseId}/topics`
        );
        const topicResult = await topicResponse.json();

        if (!topicResponse.ok) {
          throw new Error(
            topicResult.error || "Could not load course topics."
          );
        }

        if (!mounted) return;

        setCourse(selectedCourse);
        setTopics(topicResult.topics || []);
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadCourseData();

    return () => {
      mounted = false;
    };
  }, [supabase, courseId]);

  async function addTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!topicTitle.trim()) {
      setError("Please enter a topic title.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/study/courses/${courseId}/topics`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topic_title: topicTitle,
            description,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not add topic.");
      }

      setTopics((previous) => [...previous, result.topic]);
      setTopicTitle("");
      setDescription("");
      setShowForm(false);
      setSuccess("Topic added successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add topic."
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditing(topic: Topic) {
    setEditingId(topic.id);
    setEditTitle(topic.topic_title);
    setEditDescription(topic.description || "");
    setError("");
    setSuccess("");
  }

  async function saveTopic(topicId: string) {
    setError("");
    setSuccess("");

    if (!editTitle.trim()) {
      setError("Topic title cannot be empty.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/study/courses/${courseId}/topics`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: topicId,
            topic_title: editTitle,
            description: editDescription,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update topic.");
      }

      setTopics((previous) =>
        previous.map((topic) =>
          topic.id === topicId ? result.topic : topic
        )
      );

      setEditingId(null);
      setSuccess("Topic updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update topic."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(topic: Topic, status: TopicStatus) {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/study/courses/${courseId}/topics`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: topic.id,
            status,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update progress.");
      }

      setTopics((previous) =>
        previous.map((item) =>
          item.id === topic.id ? result.topic : item
        )
      );

      setSuccess("Topic progress updated.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update progress."
      );
    }
  }

  async function deleteTopic(topicId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this topic?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/study/courses/${courseId}/topics?id=${topicId}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not delete topic.");
      }

      setTopics((previous) =>
        previous.filter((topic) => topic.id !== topicId)
      );

      setSuccess("Topic deleted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete topic."
      );
    }
  }

  const completedCount = topics.filter(
    (topic) => topic.status === "completed"
  ).length;

  const inProgressCount = topics.filter(
    (topic) => topic.status === "in_progress"
  ).length;

  const notStartedCount = topics.filter(
    (topic) => topic.status === "not_started"
  ).length;

  const progress =
    topics.length > 0
      ? Math.round((completedCount / topics.length) * 100)
      : 0;

  return (
    <main className="course-topics-page">
      <div className="course-topics-container">
        <Link href="/study" className="course-back-link">
          <ArrowLeft size={17} />
          Back to Study Dashboard
        </Link>

        {loading ? (
          <div className="course-loading">
            <Loader2 size={28} className="course-spinner" />
            <p>Loading your course...</p>
          </div>
        ) : !course ? (
          <div className="course-error-panel">
            <BookOpen size={32} />
            <h2>Course unavailable</h2>
            <p>{error || "We could not find this course."}</p>
            <Link href="/study" className="course-primary-button">
              Return to Study
            </Link>
          </div>
        ) : (
          <>
            <section className="course-heading">
              <div>
                <span className="course-code-label">
                  {course.course_code}
                </span>

                <h1>{course.course_title}</h1>

                <p>
                  Manage your lecture topics and track how much of this
                  course you have studied.
                </p>

                <div className="course-meta">
                  {course.lecturer && (
                    <span>Lecturer: {course.lecturer}</span>
                  )}

                  {course.credit_unit && (
                    <span>{course.credit_unit} credit units</span>
                  )}

                  {course.semester && (
                    <span>{course.semester}</span>
                  )}
                </div>
              </div>

              <button
                className="course-primary-button"
                onClick={() => {
                  setShowForm(!showForm);
                  setError("");
                  setSuccess("");
                }}
              >
                <Plus size={17} />
                Add topic
              </button>
            </section>

            <section className="course-progress-panel">
              <div className="course-progress-top">
                <div>
                  <span className="course-section-label">
                    COURSE PROGRESS
                  </span>
                  <h2>Your learning progress</h2>
                </div>

                <strong>{progress}%</strong>
              </div>

              <div className="course-progress-track">
                <div
                  className="course-progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="course-progress-stats">
                <span>
                  <CheckCircle2 size={15} />
                  {completedCount} completed
                </span>

                <span>
                  <Clock3 size={15} />
                  {inProgressCount} in progress
                </span>

                <span>
                  <Circle size={14} />
                  {notStartedCount} not started
                </span>
              </div>
            </section>

            {error && (
              <div className="course-message course-error">
                {error}
              </div>
            )}

            {success && (
              <div className="course-message course-success">
                {success}
              </div>
            )}

            {showForm && (
              <form className="course-topic-form" onSubmit={addTopic}>
                <div className="course-form-heading">
                  <div>
                    <h2>Add lecture topic</h2>
                    <p>
                      Enter a topic your lecturer has covered or assigned.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="course-icon-button"
                    onClick={() => setShowForm(false)}
                    aria-label="Close form"
                  >
                    <X size={19} />
                  </button>
                </div>

                <label>
                  Topic title *
                  <input
                    value={topicTitle}
                    onChange={(event) =>
                      setTopicTitle(event.target.value)
                    }
                    placeholder="e.g. Introduction to Database Systems"
                    required
                  />
                </label>

                <label>
                  Description or lecture notes (optional)
                  <textarea
                    value={description}
                    onChange={(event) =>
                      setDescription(event.target.value)
                    }
                    placeholder="Add a short description or what you covered in class..."
                    rows={3}
                  />
                </label>

                <div className="course-form-actions">
                  <button
                    type="button"
                    className="course-secondary-button"
                    onClick={() => setShowForm(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="course-primary-button"
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 size={16} className="course-spinner" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Plus size={16} />
                        Save topic
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            <section className="course-topic-section">
              <div className="course-topic-section-heading">
                <div>
                  <span className="course-section-label">
                    YOUR LECTURES
                  </span>
                  <h2>Course topics</h2>
                  <p>
                    Keep this list updated as your lecturer covers new topics.
                  </p>
                </div>

                <span className="course-topic-count">
                  {topics.length} {topics.length === 1 ? "topic" : "topics"}
                </span>
              </div>

              {topics.length === 0 ? (
                <div className="course-empty">
                  <div className="course-empty-icon">
                    <BookOpen size={28} />
                  </div>

                  <h3>No topics added yet</h3>

                  <p>
                    Start by adding the first topic your lecturer has taught
                    in this course.
                  </p>

                  <button
                    className="course-primary-button"
                    onClick={() => setShowForm(true)}
                  >
                    <Plus size={16} />
                    Add first topic
                  </button>
                </div>
              ) : (
                <div className="course-topic-list">
                  {topics.map((topic, index) => (
                    <article className="course-topic-card" key={topic.id}>
                      {editingId === topic.id ? (
                        <div className="course-edit-form">
                          <h3>Edit topic</h3>

                          <label>
                            Topic title
                            <input
                              value={editTitle}
                              onChange={(event) =>
                                setEditTitle(event.target.value)
                              }
                            />
                          </label>

                          <label>
                            Description
                            <textarea
                              value={editDescription}
                              onChange={(event) =>
                                setEditDescription(event.target.value)
                              }
                              rows={3}
                            />
                          </label>

                          <div className="course-form-actions">
                            <button
                              type="button"
                              className="course-secondary-button"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              className="course-primary-button"
                              disabled={saving}
                              onClick={() => saveTopic(topic.id)}
                            >
                              <Save size={15} />
                              Save changes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="course-topic-main">
                            <div className="course-topic-number">
                              {index + 1}
                            </div>

                            <div className="course-topic-info">
                              <h3>{topic.topic_title}</h3>

                              {topic.description && (
                                <p>{topic.description}</p>
                              )}

                              <span
                                className={`course-status course-status-${topic.status}`}
                              >
                                {statusLabels[topic.status]}
                              </span>
                            </div>
                          </div>

                          <div className="course-topic-actions">
                            <label className="course-status-select-label">
                              Progress
                              <select
                                value={topic.status}
                                onChange={(event) =>
                                  updateStatus(
                                    topic,
                                    event.target.value as TopicStatus
                                  )
                                }
                              >
                                <option value="not_started">
                                  Not Started
                                </option>
                                <option value="in_progress">
                                  In Progress
                                </option>
                                <option value="completed">
                                  Completed
                                </option>
                              </select>
                            </label>

                            <button
                              className="course-icon-button"
                              onClick={() => startEditing(topic)}
                              title="Edit topic"
                              aria-label="Edit topic"
                            >
                              <ChevronRight size={18} />
                            </button>

                            <button
                              className="course-icon-button course-delete-button"
                              onClick={() => deleteTopic(topic.id)}
                              title="Delete topic"
                              aria-label="Delete topic"
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <footer className="course-topics-footer">
              <GraduationCap size={17} />
              CampusMind Study Workspace
            </footer>
          </>
        )}
      </div>

      <style jsx global>{`
        .course-topics-page {
          min-height: 100vh;
          padding: 35px 24px 55px;
          background: #f8f7f5;
          color: #242424;
        }

        .course-topics-container {
          width: 100%;
          max-width: 1050px;
          margin: 0 auto;
        }

        .course-back-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #176b43;
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 30px;
        }

        .course-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 28px;
        }

        .course-code-label {
          display: inline-block;
          padding: 7px 11px;
          border-radius: 6px;
          background: #eaf5ee;
          color: #176b43;
          font-size: 12px;
          font-weight: 700;
        }

        .course-heading h1 {
          margin: 13px 0 8px;
          color: #222;
          font-size: 30px;
          line-height: 1.3;
        }

        .course-heading p {
          margin: 0;
          color: #777;
          font-size: 14px;
          line-height: 1.7;
        }

        .course-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 16px;
        }

        .course-meta span {
          padding: 7px 10px;
          border-radius: 6px;
          background: #efeeeb;
          color: #666;
          font-size: 11px;
        }

        .course-primary-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 11px 16px;
          border: none;
          border-radius: 8px;
          background: #176b43;
          color: #fff;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
        }

        .course-primary-button:hover {
          background: #105333;
        }

        .course-primary-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .course-secondary-button {
          padding: 10px 15px;
          border: 1px solid #dedbd8;
          border-radius: 8px;
          background: #fff;
          color: #444;
          cursor: pointer;
        }

        .course-progress-panel {
          padding: 23px;
          background: #fff;
          border: 1px solid #e9e3df;
          border-radius: 13px;
          margin-bottom: 30px;
        }

        .course-progress-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 17px;
        }

        .course-section-label {
          color: #176b43;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1px;
        }

        .course-progress-top h2,
        .course-topic-section-heading h2 {
          margin: 6px 0 0;
          font-size: 19px;
          color: #242424;
        }

        .course-progress-top strong {
          color: #176b43;
          font-size: 25px;
        }

        .course-progress-track {
          width: 100%;
          height: 10px;
          overflow: hidden;
          border-radius: 20px;
          background: #eae9e6;
        }

        .course-progress-fill {
          height: 100%;
          border-radius: inherit;
          background: #176b43;
          transition: width 0.3s ease;
        }

        .course-progress-stats {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
          margin-top: 17px;
        }

        .course-progress-stats span {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #777;
          font-size: 12px;
        }

        .course-progress-stats span:first-child {
          color: #176b43;
        }

        .course-message {
          padding: 12px 15px;
          margin-bottom: 18px;
          border-radius: 8px;
          font-size: 13px;
        }

        .course-error {
          color: #a52b2b;
          background: #fff0f0;
          border: 1px solid #f2d0d0;
        }

        .course-success {
          color: #176b43;
          background: #edf8f0;
          border: 1px solid #d3ebd9;
        }

        .course-topic-form {
          padding: 22px;
          margin-bottom: 28px;
          background: #fff;
          border: 1px solid #e9e3df;
          border-radius: 13px;
        }

        .course-form-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 20px;
        }

        .course-form-heading h2 {
          margin: 0 0 6px;
          font-size: 18px;
        }

        .course-form-heading p {
          margin: 0;
          color: #777;
          font-size: 13px;
        }

        .course-topic-form label,
        .course-edit-form label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 16px;
          color: #444;
          font-size: 13px;
          font-weight: 600;
        }

        .course-topic-form input,
        .course-topic-form textarea,
        .course-edit-form input,
        .course-edit-form textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 11px 12px;
          border: 1px solid #dedbd8;
          border-radius: 7px;
          outline: none;
          background: #fff;
          color: #222;
          font: inherit;
          font-weight: 400;
        }

        .course-topic-form input:focus,
        .course-topic-form textarea:focus,
        .course-edit-form input:focus,
        .course-edit-form textarea:focus {
          border-color: #176b43;
        }

        .course-topic-form textarea,
        .course-edit-form textarea {
          resize: vertical;
        }

        .course-form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 18px;
        }

        .course-icon-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 35px;
          height: 35px;
          border: 1px solid #e9e3df;
          border-radius: 7px;
          background: #fff;
          color: #666;
          cursor: pointer;
        }

        .course-icon-button:hover {
          color: #176b43;
          border-color: #176b43;
        }

        .course-topic-section {
          margin-top: 30px;
        }

        .course-topic-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 18px;
        }

        .course-topic-section-heading p {
          margin: 7px 0 0;
          color: #777;
          font-size: 13px;
        }

        .course-topic-count {
          padding: 7px 11px;
          border-radius: 6px;
          background: #eaf5ee;
          color: #176b43;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }

        .course-topic-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .course-topic-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          padding: 18px;
          border: 1px solid #e9e3df;
          border-radius: 11px;
          background: #fff;
        }

        .course-topic-main {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          min-width: 0;
        }

        .course-topic-number {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          flex-shrink: 0;
          border-radius: 8px;
          background: #eaf5ee;
          color: #176b43;
          font-size: 13px;
          font-weight: 700;
        }

        .course-topic-info h3 {
          margin: 2px 0 6px;
          color: #242424;
          font-size: 15px;
        }

        .course-topic-info p {
          margin: 0 0 9px;
          color: #777;
          font-size: 12px;
          line-height: 1.6;
        }

        .course-status {
          display: inline-block;
          padding: 5px 8px;
          border-radius: 5px;
          font-size: 10px;
          font-weight: 600;
        }

        .course-status-not_started {
          color: #777;
          background: #f0efed;
        }

        .course-status-in_progress {
          color: #94620a;
          background: #fff4d9;
        }

        .course-status-completed {
          color: #176b43;
          background: #eaf5ee;
        }

        .course-topic-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .course-status-select-label {
          display: flex;
          flex-direction: column;
          gap: 5px;
          color: #777;
          font-size: 10px;
        }

        .course-status-select-label select {
          padding: 8px;
          border: 1px solid #dedbd8;
          border-radius: 6px;
          background: #fff;
          color: #444;
          font-size: 11px;
        }

        .course-delete-button:hover {
          color: #b52d2d;
          border-color: #b52d2d;
        }

        .course-edit-form {
          width: 100%;
        }

        .course-edit-form h3 {
          margin: 0 0 17px;
          font-size: 16px;
        }

        .course-empty,
        .course-loading,
        .course-error-panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 45px 20px;
          text-align: center;
          border: 1px dashed #dedbd8;
          border-radius: 12px;
          background: #fff;
        }

        .course-empty-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 58px;
          height: 58px;
          margin-bottom: 15px;
          border-radius: 50%;
          background: #eaf5ee;
          color: #176b43;
        }

        .course-empty h3,
        .course-error-panel h2 {
          margin: 0 0 8px;
          font-size: 17px;
        }

        .course-empty p,
        .course-error-panel p,
        .course-loading p {
          max-width: 420px;
          margin: 0 0 18px;
          color: #777;
          font-size: 13px;
          line-height: 1.7;
        }

        .course-loading {
          min-height: 200px;
          border: none;
        }

        .course-error-panel {
          gap: 10px;
          color: #777;
        }

        .course-spinner {
          animation: course-spin 1s linear infinite;
        }

        @keyframes course-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .course-topics-footer {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 40px;
          color: #888;
          font-size: 12px;
        }

        @media (max-width: 700px) {
          .course-topics-page {
            padding: 22px 15px 40px;
          }

          .course-heading {
            flex-direction: column;
          }

          .course-heading h1 {
            font-size: 24px;
          }

          .course-heading > button {
            width: 100%;
          }

          .course-progress-panel {
            padding: 17px;
          }

          .course-progress-stats {
            flex-direction: column;
            gap: 10px;
          }

          .course-topic-card {
            align-items: flex-start;
            flex-direction: column;
          }

          .course-topic-actions {
            width: 100%;
            flex-wrap: wrap;
          }

          .course-status-select-label {
            flex: 1;
          }

          .course-status-select-label select {
            width: 100%;
          }

          .course-topic-section-heading {
            align-items: flex-start;
          }
        }
      `}</style>
    </main>
  );
}
