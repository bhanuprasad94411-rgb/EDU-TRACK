
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/instructor.css";

const InstructorDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [courses, setCourses] = useState([]);
    const [assessmentCount, setAssessmentCount] = useState(0);
    const [enrollmentRequests, setEnrollmentRequests] = useState([]);
    const [reviewingKey, setReviewingKey] = useState("");

    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState("");
    const [courseMessage, setCourseMessage] = useState("");

    const [showCourseForm, setShowCourseForm] = useState(false);

    const [courseData, setCourseData] = useState({
        title: "",
        description: "",
        category: "",
        level: "Beginner"
    });

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const results = await Promise.allSettled([
                    API.get("/courses"),
                    API.get("/assessments/instructor"),
                    API.get("/courses/enrollment-requests")
                ]);

                if (results[0].status === "fulfilled") {
                    const allCourses =
                        results[0].value.data.courses || [];

                    const currentUserId = user?._id || user?.id;

                    const instructorCourses = allCourses.filter(
                        (course) => {
                            const instructorId =
                                typeof course.instructor === "object"
                                    ? course.instructor?._id
                                    : course.instructor;

                            return Boolean(
                                currentUserId &&
                                instructorId === currentUserId
                            );
                        }
                    );

                    setCourses(instructorCourses);
                } else {
                    setError(
                        results[0].reason.response?.data?.message ||
                        "Unable to load courses."
                    );
                }

                if (results[1].status === "fulfilled") {
                    const assessments =
                        results[1].value.data.assessments || [];

                    setAssessmentCount(assessments.length);
                }

                if (results[2].status === "fulfilled") {
                    setEnrollmentRequests(
                        results[2].value.data.requests || []
                    );
                }
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, [user?._id, user?.id]);

    const totalStudents = new Set(
        courses.flatMap((course) =>
            (course.enrolledStudents || []).map((student) =>
                typeof student === "object"
                    ? student._id
                    : student
            )
        )
    ).size;

    const handleCreateCourse = async (e) => {
        e.preventDefault();

        setCreating(true);
        setCourseMessage("");
        setError("");

        try {
            const response = await API.post(
                "/courses",
                courseData
            );

            setCourses((previousCourses) => [
                ...previousCourses,
                response.data.course
            ]);

            setCourseMessage("Course created successfully!");

            setCourseData({
                title: "",
                description: "",
                category: "",
                level: "Beginner"
            });

            setShowCourseForm(false);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create course."
            );
        } finally {
            setCreating(false);
        }
    };

    const handleReviewEnrollment = async (courseId, studentId, status) => {
        const key = `${courseId}-${studentId}`;
        setReviewingKey(key);
        setCourseMessage("");
        setError("");

        try {
            const response = await API.patch(
                `/courses/${courseId}/enrollments/${studentId}`,
                { status }
            );

            setEnrollmentRequests((prev) =>
                prev.filter(
                    (req) =>
                        !(req.courseId === courseId && req.student._id === studentId)
                )
            );

            if (status === "approved") {
                setCourses((prev) =>
                    prev.map((course) =>
                        course._id === courseId
                            ? {
                                ...course,
                                enrolledStudents: [
                                    ...(course.enrolledStudents || []),
                                    studentId
                                ]
                            }
                            : course
                    )
                );
            }

            setCourseMessage(
                response.data.message || `Enrollment ${status} successfully!`
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to review enrollment request."
            );
        } finally {
            setReviewingKey("");
        }
    };

    const resetCourseForm = () => {
        setCourseData({
            title: "",
            description: "",
            category: "",
            level: "Beginner"
        });

        setShowCourseForm(false);
        setCourseMessage("");
    };

    return (
        <AppLayout
            breadcrumb="Instructor / Overview"
            title="Instructor Dashboard"
            subtitle={`Welcome back, ${user?.name || "Instructor"}!`}
            actions={
                <button
                    type="button"
                    className="btn-primary-sm"
                    onClick={() => navigate("/instructor/ai-generator")}
                >
                    ✦ Generate AI Questions
                </button>
            }
        >
                {/* Welcome Section */}
                <section className="dashboard-welcome">
                    <h2>Teaching Overview</h2>
                    <p>
                        Manage your courses, learning resources,
                        questions, and student assessments in one place.
                    </p>
                </section>

                {/* Dashboard Statistics */}
                <section className="dashboard-stats">

                    <div className="stat-card">
                        <h3>{courses.length}</h3>
                        <p>Total Courses</p>
                    </div>

                    <div className="stat-card">
                        <h3>{assessmentCount}</h3>
                        <p>Total Assessments</p>
                    </div>

                    <div className="stat-card">
                        <h3>{totalStudents}</h3>
                        <p>Enrolled Students</p>
                    </div>

                    <div className="stat-card">
                        <h3>{enrollmentRequests.length}</h3>
                        <p>Pending Requests</p>
                    </div>

                </section>

                {/* Enrollment Requests */}
                <section className="courses-section" id="enrollment-requests">
                    <div className="courses-heading">
                        <div>
                            <h2>Pending Enrollment Requests</h2>
                            <p>
                                Approve or reject students waiting to join your courses.
                            </p>
                        </div>
                        <span className="status-pill status-pending">
                            {enrollmentRequests.length} Pending
                        </span>
                    </div>

                    {enrollmentRequests.length === 0 ? (
                        <p className="helper-text">
                            No pending enrollment requests right now.
                        </p>
                    ) : (
                        <div className="admin-table-container">
                            <table className="admin-users-table">
                                <thead>
                                    <tr>
                                        <th>Student</th>
                                        <th>Email</th>
                                        <th>Course</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {enrollmentRequests.map((req) => {
                                        const key = `${req.courseId}-${req.student._id}`;
                                        const isBusy = reviewingKey === key;

                                        return (
                                            <tr key={key}>
                                                <td><strong>{req.student.name}</strong></td>
                                                <td>{req.student.email}</td>
                                                <td>{req.courseTitle}</td>
                                                <td>
                                                    <div className="card-actions-row" style={{ marginTop: 0 }}>
                                                        <button
                                                            type="button"
                                                            className="btn-primary-sm"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleReviewEnrollment(
                                                                    req.courseId,
                                                                    req.student._id,
                                                                    "approved"
                                                                )
                                                            }
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn-danger-sm"
                                                            disabled={isBusy}
                                                            onClick={() =>
                                                                handleReviewEnrollment(
                                                                    req.courseId,
                                                                    req.student._id,
                                                                    "rejected"
                                                                )
                                                            }
                                                        >
                                                            Reject
                                                        </button>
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

                {/* Quick Actions */}
                <section className="instructor-quick-actions">
                    <h2>Quick Actions</h2>

                    <div className="instructor-action-grid">

                        <button
                            onClick={() =>
                                navigate("/instructor/materials")
                            }
                        >
                            📚 Manage Materials
                        </button>

                        <button
                            onClick={() =>
                                navigate("/instructor/questions")
                            }
                        >
                            ❓ Manage Questions
                        </button>

                        <button
                            onClick={() =>
                                navigate("/instructor/ai-generator")
                            }
                        >
                            ✨ Generate AI Questions
                        </button>

                        <button
                            onClick={() =>
                                navigate("/instructor/assessments")
                            }
                        >
                            📝 Manage Assessments
                        </button>

                    </div>
                </section>

                {/* Course Management */}
                <section
                    className="courses-section"
                    id="my-courses"
                >

                    <div className="courses-heading">
                        <div>
                            <h2>My Courses</h2>
                            <p>
                                Create and manage your learning courses.
                            </p>
                        </div>

                        <button
                            className="create-course-btn"
                            onClick={() => {
                                setShowCourseForm(!showCourseForm);
                                setCourseMessage("");
                                setError("");
                            }}
                        >
                            {showCourseForm
                                ? "Cancel"
                                : "+ Create Course"}
                        </button>
                    </div>

                    {courseMessage && (
                        <p className="success-message">
                            {courseMessage}
                        </p>
                    )}

                    {error && (
                        <p className="error-message">
                            {error}
                        </p>
                    )}

                    {/* Create Course Form */}
                    {showCourseForm && (
                        <form
                            className="course-form"
                            onSubmit={handleCreateCourse}
                        >
                            <h3>Create New Course</h3>

                            <input
                                type="text"
                                placeholder="Course Title"
                                value={courseData.title}
                                onChange={(e) =>
                                    setCourseData({
                                        ...courseData,
                                        title: e.target.value
                                    })
                                }
                                required
                            />

                            <textarea
                                placeholder="Course Description"
                                value={courseData.description}
                                onChange={(e) =>
                                    setCourseData({
                                        ...courseData,
                                        description: e.target.value
                                    })
                                }
                                required
                            />

                            <input
                                type="text"
                                placeholder="Category"
                                value={courseData.category}
                                onChange={(e) =>
                                    setCourseData({
                                        ...courseData,
                                        category: e.target.value
                                    })
                                }
                                required
                            />

                            <select
                                value={courseData.level}
                                onChange={(e) =>
                                    setCourseData({
                                        ...courseData,
                                        level: e.target.value
                                    })
                                }
                            >
                                <option value="Beginner">
                                    Beginner
                                </option>
                                <option value="Intermediate">
                                    Intermediate
                                </option>
                                <option value="Advanced">
                                    Advanced
                                </option>
                            </select>

                            <div className="course-form-actions">
                                <button
                                    type="submit"
                                    disabled={creating}
                                >
                                    {creating
                                        ? "Creating..."
                                        : "Save Course"}
                                </button>

                                <button
                                    type="button"
                                    onClick={resetCourseForm}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Course List */}
                    {loading ? (
                        <p>Loading courses...</p>
                    ) : courses.length === 0 ? (
                        <div className="instructor-empty-state">
                            <h3>No courses created yet</h3>
                            <p>
                                Create your first course to start
                                managing learning resources and assessments.
                            </p>
                        </div>
                    ) : (
                        <div className="course-grid">
                            {courses.map((course) => (
                                <div
                                    className="course-card"
                                    key={course._id}
                                >
                                    <h3>{course.title}</h3>

                                    <p>{course.description}</p>

                                    <span>
                                        {course.category}
                                    </span>

                                    <p>
                                        Level: {course.level} • Students: {course.enrolledStudents?.length || 0}
                                    </p>

                                    <div className="card-actions-row">
                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() =>
                                                navigate("/instructor/materials")
                                            }
                                        >
                                            Manage Materials →
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                </section>

        </AppLayout>
    );
};

export default InstructorDashboard;
