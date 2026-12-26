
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

    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState("");
    const [courseMessage, setCourseMessage] = useState("");

    const [showCourseForm, setShowCourseForm] = useState(false);
    const [editingCourseId, setEditingCourseId] = useState(null);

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
            if (editingCourseId) {
                const response = await API.put(
                    `/courses/${editingCourseId}`,
                    courseData
                );
                setCourses((previousCourses) =>
                    previousCourses.map((course) =>
                        course._id === editingCourseId
                            ? response.data.course
                            : course
                    )
                );
                setCourseMessage(
                    response.data.message || "Course updated successfully!"
                );
            } else {
                const response = await API.post(
                    "/courses",
                    courseData
                );

                setCourses((previousCourses) => [
                    ...previousCourses,
                    response.data.course
                ]);

                setCourseMessage("Course created successfully!");
            }

            setCourseData({
                title: "",
                description: "",
                category: "",
                level: "Beginner"
            });

            setEditingCourseId(null);
            setShowCourseForm(false);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                (editingCourseId
                    ? "Unable to update course."
                    : "Unable to create course.")
            );
        } finally {
            setCreating(false);
        }
    };

    const handleEditCourse = (course) => {
        setEditingCourseId(course._id);
        setCourseData({
            title: course.title || "",
            description: course.description || "",
            category: course.category || "",
            level: course.level || "Beginner"
        });
        setCourseMessage("");
        setError("");
        setShowCourseForm(true);
        const section = document.getElementById("my-courses");
        if (section) section.scrollIntoView({ behavior: "smooth" });
    };

    const resetCourseForm = () => {
        setCourseData({
            title: "",
            description: "",
            category: "",
            level: "Beginner"
        });

        setEditingCourseId(null);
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

                    <div
                        className="stat-card"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate("/instructor/students")}
                    >
                        <h3>{enrollmentRequests.length}</h3>
                        <p>Pending Requests</p>
                    </div>

                </section>

                {/* Quick Actions */}
                <section className="instructor-quick-actions">
                    <h2>Quick Actions</h2>

                    <div className="instructor-action-grid">

                        <button
                            onClick={() =>
                                navigate("/instructor/students")
                            }
                        >
                            ☺ Manage Students
                        </button>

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

                        <button
                            onClick={() =>
                                navigate("/instructor/analytics")
                            }
                        >
                            📊 Class Analytics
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

                    {/* Create / Edit Course Form */}
                    {showCourseForm && (
                        <form
                            className="course-form"
                            onSubmit={handleCreateCourse}
                        >
                            <h3>{editingCourseId ? "Edit Course Details" : "Create New Course"}</h3>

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
                                        ? "Saving..."
                                        : editingCourseId
                                            ? "Save Changes"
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
                                            className="btn-primary-sm"
                                            onClick={() =>
                                                navigate(`/instructor/students?courseId=${course._id}`)
                                            }
                                        >
                                            View Students ({course.enrolledStudents?.length || 0})
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() =>
                                                navigate("/instructor/materials")
                                            }
                                        >
                                            Manage Materials →
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() => handleEditCourse(course)}
                                        >
                                            Edit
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
