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
                <h2>Course Catalog</h2>

                {loading ? (
                    <p>Loading courses...</p>
                ) : courses.length === 0 ? (
                    <p>No active courses available yet.</p>
                ) : (
                    <div className="course-grid">
                        {courses.map((course) => {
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
