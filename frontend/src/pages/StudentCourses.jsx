import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/student.css";

const StudentCourses = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [levelFilter, setLevelFilter] = useState("All");
    const [loading, setLoading] = useState(true);
    const [enrollingId, setEnrollingId] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const response = await API.get("/courses");
                setCourses(response.data.courses || []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load courses."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchCourses();
    }, []);

    const isEnrolled = (course) => {
        if (!currentUserId) return false;
        return (course.enrolledStudents || []).some((student) => {
            const studentId =
                typeof student === "string" ? student : student._id;
            return String(studentId) === String(currentUserId);
        });
    };

    const isPending = (course) => {
        if (!currentUserId) return false;
        return (course.pendingEnrollments || []).some((student) => {
            const studentId =
                typeof student === "string" ? student : student._id;
            return String(studentId) === String(currentUserId);
        });
    };

    const handleEnroll = async (courseId) => {
        setError("");
        setMessage("");
        setEnrollingId(courseId);

        try {
            const response = await API.post(`/courses/${courseId}/enroll`);
            setMessage(
                response.data.message ||
                "Enrollment request submitted! Waiting for instructor approval."
            );
            setCourses((previous) =>
                previous.map((course) =>
                    course._id === courseId
                        ? {
                            ...course,
                            pendingEnrollments: [
                                ...(course.pendingEnrollments || []),
                                currentUserId
                            ]
                        }
                        : course
                )
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit enrollment request."
            );
        } finally {
            setEnrollingId("");
        }
    };

    const filteredCourses = courses.filter((course) => {
        const matchesLevel =
            levelFilter === "All" || course.level === levelFilter;
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
            !query ||
            (course.title || "").toLowerCase().includes(query) ||
            (course.description || "").toLowerCase().includes(query) ||
            (course.category || "").toLowerCase().includes(query);
        return matchesLevel && matchesSearch;
    });

    return (
        <AppLayout
            breadcrumb="Student / Browse Courses"
            title="Available Courses"
            subtitle="Browse and enroll in courses to access learning materials and assessments."
        >

            <div className="info-banner">
                <span>
                    <strong>Enrollment Rule:</strong> Submit a request to join a course. Course materials and assessments unlock once the instructor approves your request.
                </span>
            </div>

            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            <section className="courses-section">
                <div className="courses-heading">
                    <div>
                        <h2>Course Catalog ({filteredCourses.length})</h2>
                        <p>Search courses by title, category, or description, or filter by level.</p>
                    </div>
                </div>

                {courses.length > 0 && (
                    <div className="admin-filters" style={{ marginBottom: "16px", display: "flex", gap: "12px", flexWrap: "wrap" }}>
                        <input
                            type="text"
                            placeholder="Search courses..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ flex: "1 1 240px" }}
                        />
                        <select
                            value={levelFilter}
                            onChange={(e) => setLevelFilter(e.target.value)}
                            style={{ flex: "0 0 180px" }}
                        >
                            <option value="All">All Levels</option>
                            <option value="Beginner">Beginner</option>
                            <option value="Intermediate">Intermediate</option>
                            <option value="Advanced">Advanced</option>
                        </select>
                    </div>
                )}

                {loading ? (
                    <p>Loading courses...</p>
                ) : courses.length === 0 ? (
                    <p>No active courses available yet.</p>
                ) : filteredCourses.length === 0 ? (
                    <p className="helper-text">No courses match your search or level filter.</p>
                ) : (
                    <div className="course-grid">
                        {filteredCourses.map((course) => {
                            const enrolled = isEnrolled(course);
                            const pending = isPending(course);

                            return (
                                <div className="course-card" key={course._id}>
                                    <h3>{course.title}</h3>
                                    <p>{course.description}</p>
                                    <span>{course.category}</span>
                                    <p>
                                        <strong>Level:</strong> {course.level}
                                    </p>
                                    <p>
                                        <strong>Instructor:</strong>{" "}
                                        {course.instructor?.name || "Instructor"}
                                    </p>
                                    <p>
                                        <strong>Enrolled:</strong>{" "}
                                        {course.enrolledStudents?.length || 0}{" "}
                                        {(course.enrolledStudents?.length || 0) === 1
                                            ? "student"
                                            : "students"}
                                    </p>

                                    <div className="card-actions-row">
                                        {enrolled ? (
                                            <>
                                                <span className="status-pill status-approved">
                                                    Enrolled
                                                </span>
                                                <button
                                                    type="button"
                                                    className="btn-secondary-sm"
                                                    onClick={() =>
                                                        navigate("/student/materials")
                                                    }
                                                >
                                                    View Materials
                                                </button>
                                            </>
                                        ) : pending ? (
                                            <span className="status-pill status-pending">
                                                Pending Approval
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                className="btn-primary-sm"
                                                disabled={enrollingId === course._id}
                                                onClick={() =>
                                                    handleEnroll(course._id)
                                                }
                                            >
                                                {enrollingId === course._id
                                                    ? "Submitting..."
                                                    : "Request Enrollment"}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </AppLayout>
    );
};

export default StudentCourses;
