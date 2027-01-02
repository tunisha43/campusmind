
"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronRight,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Presentation,
  Settings,
  Sparkles,
  UserRound,
  X,
  Trash2,
  Loader2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type AcademicProfile = {
  id: string;
  faculty: string | null;
  department: string | null;
  level: string | null;
  semester: string | null;
  session: string | null;
};

type Course = {
  id: string;
  course_code: string;
  course_title: string;
  lecturer: string | null;
  credit_unit: number | null;
  semester: string | null;
  academic_profile_id: string | null;
};

export default function StudyPage() {
  const [supabase] = useState(() => createClient());

  const [courses, setCourses] = useState<Course[]>([]);
  const [academic, setAcademic] = useState<AcademicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [lecturer, setLecturer] = useState("");
  const [creditUnit, setCreditUnit] = useState("");
  const [semester, setSemester] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadStudyData() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          window.location.href = "/login";
          return;
        }

        const response = await fetch("/api/study/courses");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not load your courses.");
        }

        if (!mounted) return;

        setCourses(result.courses || []);
        setAcademic(result.academicProfile || null);

        if (result.academicProfile?.semester) {
          setSemester(result.academicProfile.semester);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading Study."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadStudyData();

    return () => {
      mounted = false;
    };
  }, [supabase]);

  async function logout() {
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  async function addCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!courseCode.trim() || !courseTitle.trim()) {
      setError("Please enter the course code and course title.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/study/courses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          course_code: courseCode,
          course_title: courseTitle,
          lecturer,
          credit_unit: creditUnit,
          semester,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not add this course.");
      }

      setCourses((previous) => [...previous, result.course]);

      setCourseCode("");
      setCourseTitle("");
      setLecturer("");
      setCreditUnit("");
      setShowForm(false);
      setSuccess("Course added successfully.");

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add this course."
      );
    } finally {
      setSaving(false);
    }
  }

  const schoolLine = [
    academic?.department,
    academic?.level,
  ].filter(Boolean).join(" · ");

  const totalCredits = courses.reduce(
    (total, course) => total + (course.credit_unit || 0),
    0
  );

  return (
    <div className="cm-dashboard study-dashboard">
      <aside className={`cm-sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="cm-sidebar-top">
          <Link href="/" className="cm-brand">
            <span className="cm-brand-mark">
              <GraduationCap size={20} />
            </span>
            <span>Campus<span>Mind</span></span>
          </Link>

          <button
            className="cm-close-menu"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <nav className="cm-nav">
          <p className="cm-nav-label">Workspace</p>

          <Link href="/dashboard" className="cm-nav-item">
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </Link>

          <Link href="/assignments" className="cm-nav-item">
            <FileText size={18} />
            <span>Assignments</span>
          </Link>

          <Link href="/projects" className="cm-nav-item">
            <BookOpen size={18} />
            <span>Projects</span>
          </Link>

          <Link href="/study" className="cm-nav-item active">
            <GraduationCap size={18} />
            <span>Study</span>
          </Link>

          <Link href="/powerpoint" className="cm-nav-item">
            <Presentation size={18} />
            <span>PowerPoint</span>
          </Link>

          <Link href="/documents" className="cm-nav-item">
            <FileText size={18} />
            <span>PDF Studio</span>
          </Link>

          <p className="cm-nav-label cm-nav-label-spaced">Account</p>

          <Link href="/profile" className="cm-nav-item">
            <UserRound size={18} />
            <span>Profile</span>
          </Link>

          <Link href="/settings" className="cm-nav-item">
            <Settings size={18} />
            <span>Settings</span>
          </Link>
        </nav>

        <div className="cm-sidebar-bottom">
          <button className="cm-logout" onClick={logout}>
            <LogOut size={17} />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="cm-mobile-overlay"
          onClick={() => setMenuOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="cm-main">
        <header className="cm-topbar">
          <button
            className="cm-menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <div className="cm-mobile-brand">
            <Link href="/" className="cm-brand">
              <span className="cm-brand-mark">
                <GraduationCap size={18} />
              </span>
              <span>Campus<span>Mind</span></span>
            </Link>
          </div>

          <div className="cm-topbar-actions">
            <Link href="/profile" className="cm-avatar" aria-label="Profile">
              S
            </Link>
          </div>
        </header>

        <div className="cm-content">
          <section className="cm-welcome study-welcome">
            <div>
              <p className="cm-eyebrow">YOUR LEARNING WORKSPACE</p>
              <h1>Study smarter <span>📚</span></h1>
              <p className="cm-subtitle">
                Organise your courses, follow your lectures and prepare for exams with CampusMind.
              </p>

              <div className="cm-student-meta">
                {academic?.department && (
                  <span>
                    <GraduationCap size={14} />
                    {academic.department}
                  </span>
                )}

                {academic?.level && (
                  <span>
                    <BookOpen size={14} />
                    {academic.level}
                  </span>
                )}

                {academic?.semester && (
                  <span>{academic.semester}</span>
                )}
              </div>
            </div>

            <button
              className="cm-ai-header-button"
              onClick={() => setShowForm(true)}
            >
              <Plus size={16} />
              Add course
            </button>
          </section>

          <section className="cm-ai-card study-ai-card">
            <div className="cm-ai-icon">
              <Brain size={24} />
            </div>

            <div className="cm-ai-copy">
              <span className="cm-ai-label">
                <Sparkles size={13} />
                CAMPUSMIND STUDY
              </span>

              <h2>Your academic journey, organised.</h2>

              <p>
                Add the courses you are taking and the topics taught in each course.
                CampusMind will help you turn them into a personal study plan.
              </p>
            </div>

            <Link href="/documents/study" className="cm-ai-action">
              Open PDF Assistant <ArrowRight size={16} />
            </Link>
          </section>

          <section className="study-stats">
            <div className="study-stat-card">
              <div className="study-stat-icon">
                <BookOpen size={20} />
              </div>
              <div>
                <span>Total courses</span>
                <strong>{loading ? "—" : courses.length}</strong>
              </div>
            </div>

            <div className="study-stat-card">
              <div className="study-stat-icon">
                <GraduationCap size={20} />
              </div>
              <div>
                <span>Credit units</span>
                <strong>{loading ? "—" : totalCredits}</strong>
              </div>
            </div>

            <div className="study-stat-card">
              <div className="study-stat-icon">
                <Sparkles size={20} />
              </div>
              <div>
                <span>Study workspace</span>
                <strong>Active</strong>
              </div>
            </div>
          </section>

          <section className="cm-section study-courses-section">
            <div className="cm-section-heading">
              <div>
                <p className="cm-section-kicker">YOUR ACADEMICS</p>
                <h2>My courses</h2>
                <p className="cm-subtitle">
                  Manage the courses you are currently studying.
                </p>
              </div>

              <button
                className="study-add-button"
                onClick={() => {
                  setError("");
                  setSuccess("");
                  setShowForm(!showForm);
                }}
              >
                <Plus size={17} />
                Add course
              </button>
            </div>

            {error && (
              <div className="study-message study-error">
                {error}
              </div>
            )}

            {success && (
              <div className="study-message study-success">
                {success}
              </div>
            )}

            {showForm && (
              <form className="study-course-form" onSubmit={addCourse}>
                <div className="study-form-heading">
                  <div>
                    <h3>Add a course</h3>
                    <p>Enter the details of one of your courses.</p>
                  </div>

                  <button
                    type="button"
                    className="study-form-close"
                    onClick={() => setShowForm(false)}
                    aria-label="Close form"
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="study-form-grid">
                  <label>
                    Course code *
                    <input
                      value={courseCode}
                      onChange={(event) => setCourseCode(event.target.value)}
                      placeholder="e.g. CSC 301"
                      required
                    />
                  </label>

                  <label>
                    Course title *
                    <input
                      value={courseTitle}
                      onChange={(event) => setCourseTitle(event.target.value)}
                      placeholder="e.g. Database Management"
                      required
                    />
                  </label>

                  <label>
                    Lecturer
                    <input
                      value={lecturer}
                      onChange={(event) => setLecturer(event.target.value)}
                      placeholder="Lecturer's name"
                    />
                  </label>

                  <label>
                    Credit units
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={creditUnit}
                      onChange={(event) => setCreditUnit(event.target.value)}
                      placeholder="e.g. 3"
                    />
                  </label>

                  <label>
                    Semester
                    <select
                      value={semester}
                      onChange={(event) => setSemester(event.target.value)}
                    >
                      <option value="">Select semester</option>
                      <option value="First Semester">First Semester</option>
                      <option value="Second Semester">Second Semester</option>
                      <option value="First">First</option>
                      <option value="Second">Second</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                </div>

                <div className="study-form-actions">
                  <button
                    type="button"
                    className="study-cancel-button"
                    onClick={() => setShowForm(false)}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="study-save-button"
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 size={16} className="study-spinner" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Plus size={16} />
                        Save course
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {loading ? (
              <div className="study-empty">
                <Loader2 size={26} className="study-spinner" />
                <p>Loading your courses...</p>
              </div>
            ) : courses.length === 0 ? (
              <div className="study-empty">
                <div className="study-empty-icon">
                  <BookOpen size={28} />
                </div>

                <h3>You haven't added any courses yet.</h3>

                <p>
                  Start by adding the courses you are taking this semester.
                  You can add the topics taught in each course later.
                </p>

                <button
                  className="study-save-button"
                  onClick={() => setShowForm(true)}
                >
                  <Plus size={16} />
                  Add your first course
                </button>
              </div>
            ) : (
              <div className="study-course-grid">
                        {courses.map((course) => (
                          <Link
                            href={`/study/courses/${course.id}`}
                            className="study-course-card"
                            key={course.id}
                          >
                            <div className="study-course-card-top">
                              <span className="study-course-code">
                                {course.course_code}
                              </span>
                      
                              <BookOpen size={19} />
                            </div>
                      
                            <h3>{course.course_title}</h3>
                      
                            {course.lecturer && (
                              <p className="study-course-lecturer">
                                Lecturer: {course.lecturer}
                              </p>
                            )}
                      
                            <div className="study-course-details">
                              {course.credit_unit && (
                                <span>{course.credit_unit} credit units</span>
                              )}
                      
                              {course.semester && (
                                <span>{course.semester}</span>
                              )}
                            </div>
                      
                            <div className="study-course-footer">
                              <span>Manage course topics</span>
                              <ChevronRight size={17} />
                            </div>
                          </Link>
                        ))}
                      </div>

                    <h3>{course.course_title}</h3>

                    {course.lecturer && (
                      <p className="study-course-lecturer">
                        Lecturer: {course.lecturer}
                      </p>
                    )}

                    <div className="study-course-details">
                      {course.credit_unit && (
                        <span>{course.credit_unit} credit units</span>
                      )}

                      {course.semester && (
                        <span>{course.semester}</span>
                      )}
                    </div>

                    <div className="study-course-footer">
                      <span>Topics coming next</span>
                      <ChevronRight size={17} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="cm-panel study-next-panel">
            <div className="study-next-icon">
              <Sparkles size={22} />
            </div>

            <div>
              <p className="cm-section-kicker">NEXT STEP</p>
              <h2>Keep track of what your lecturers teach.</h2>
              <p>
                After adding your courses, you'll be able to add lecture topics
                to each course and build your personal revision plan.
              </p>
            </div>
          </section>

          <footer className="cm-dashboard-footer">
            <span>CampusMind</span>
            <span>Built for students, wherever they study.</span>
          </footer>
        </div>
      </main>

      <style jsx global>{`
        .study-dashboard .study-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin: 25px 0 35px;
        }

        .study-stat-card {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 19px;
          background: #fff;
          border: 1px solid #eee8e5;
          border-radius: 13px;
        }

        .study-stat-icon {
          width: 43px;
          height: 43px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 11px;
          color: #176b43;
          background: #eaf5ee;
          flex-shrink: 0;
        }

        .study-stat-card span {
          display: block;
          color: #777;
          font-size: 12px;
          margin-bottom: 5px;
        }

        .study-stat-card strong {
          color: #242424;
          font-size: 21px;
        }

        .study-courses-section {
          margin-top: 10px;
        }

        .study-add-button,
        .study-save-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: none;
          border-radius: 8px;
          padding: 11px 16px;
          background: #176b43;
          color: white;
          font-weight: 600;
          cursor: pointer;
          font-size: 13px;
        }

        .study-add-button:hover,
        .study-save-button:hover {
          background: #105333;
        }

        .study-save-button:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .study-course-form {
          background: #fff;
          border: 1px solid #e9e3df;
          border-radius: 13px;
          padding: 22px;
          margin: 22px 0;
        }

        .study-form-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
        }

        .study-form-heading h3 {
          margin: 0 0 6px;
          color: #242424;
          font-size: 17px;
        }

        .study-form-heading p {
          margin: 0;
          color: #777;
          font-size: 13px;
        }

        .study-form-close {
          border: none;
          background: transparent;
          color: #777;
          cursor: pointer;
        }

        .study-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 17px;
        }

        .study-form-grid label {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: #444;
          font-size: 13px;
          font-weight: 600;
        }

        .study-form-grid input,
        .study-form-grid select {
          width: 100%;
          min-height: 43px;
          padding: 10px 12px;
          border: 1px solid #dedbd8;
          border-radius: 7px;
          background: #fff;
          color: #222;
          font-size: 13px;
          outline: none;
          box-sizing: border-box;
        }

        .study-form-grid input:focus,
        .study-form-grid select:focus {
          border-color: #176b43;
          box-shadow: 0 0 0 2px rgba(23, 107, 67, 0.09);
        }

        .study-form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 22px;
        }

        .study-cancel-button {
          padding: 10px 15px;
          border: 1px solid #dedbd8;
          background: white;
          color: #444;
          border-radius: 8px;
          cursor: pointer;
        }

        .study-message {
          padding: 12px 15px;
          border-radius: 8px;
          margin: 16px 0;
          font-size: 13px;
        }

        .study-error {
          color: #a52b2b;
          background: #fff0f0;
          border: 1px solid #f2d0d0;
        }

        .study-success {
          color: #176b43;
          background: #edf8f0;
          border: 1px solid #d3ebd9;
        }

        .study-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 48px 20px;
          margin-top: 20px;
          border: 1px dashed #dedbd8;
          border-radius: 13px;
          background: #fff;
        }

        .study-empty-icon {
          width: 58px;
          height: 58px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #176b43;
          background: #eaf5ee;
          border-radius: 50%;
          margin-bottom: 15px;
        }

        .study-empty h3 {
          color: #252525;
          font-size: 17px;
          margin: 0 0 8px;
        }

        .study-empty p {
          max-width: 440px;
          color: #777;
          font-size: 13px;
          line-height: 1.7;
          margin: 0 0 20px;
        }

        .study-course-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
          margin-top: 22px;
        }

        .study-course-card {
          background: #fff;
          border: 1px solid #e9e3df;
          border-radius: 12px;
          padding: 19px;
          min-width: 0;
        }

        .study-course-card-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: #176b43;
          margin-bottom: 15px;
        }

        .study-course-code {
          background: #eaf5ee;
          color: #176b43;
          border-radius: 6px;
          padding: 6px 9px;
          font-size: 12px;
          font-weight: 700;
        }

        .study-course-card h3 {
          color: #242424;
          font-size: 16px;
          margin: 0 0 9px;
        }

        .study-course-lecturer {
          font-size: 12px;
          color: #777;
          margin: 0 0 13px;
        }

        .study-course-details {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .study-course-details span {
          font-size: 11px;
          color: #666;
          background: #f5f4f2;
          padding: 6px 8px;
          border-radius: 5px;
        }

        .study-course-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-top: 1px solid #eee;
          padding-top: 13px;
          margin-top: 17px;
          color: #176b43;
          font-size: 12px;
        }

        .study-next-panel {
          display: flex;
          align-items: flex-start;
          gap: 17px;
          margin-top: 30px;
          padding: 23px;
        }

        .study-next-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          border-radius: 10px;
          color: #176b43;
          background: #eaf5ee;
          flex-shrink: 0;
        }

        .study-next-panel h2 {
          color: #252525;
          font-size: 17px;
          margin: 7px 0;
        }

        .study-next-panel p:last-child {
          color: #777;
          font-size: 13px;
          line-height: 1.6;
          margin: 0;
        }

        .study-spinner {
          animation: study-spin 1s linear infinite;
        }

        @keyframes study-spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 700px) {
          .study-dashboard .study-stats {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .study-course-grid {
            grid-template-columns: 1fr;
          }

          .study-form-grid {
            grid-template-columns: 1fr;
          }

          .study-courses-section .cm-section-heading {
            align-items: flex-start;
            gap: 14px;
          }

          .study-add-button {
            padding: 10px 12px;
            white-space: nowrap;
          }

          .study-next-panel {
            padding: 18px;
          }
        }

        .study-course-card {
          display: block;
          text-decoration: none;
          color: inherit;
          cursor: pointer;
          transition: border-color 0.2s ease, transform 0.2s ease;
        }
        
        .study-course-card:hover {
          border-color: #176b43;
          transform: translateY(-2px);
        }
      `}</style>
    </div>
  );
}
