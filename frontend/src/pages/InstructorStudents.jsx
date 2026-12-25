import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import "../styles/instructor.css";

const getInitials = (name = "S") =>
    name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "S";

const InstructorStudents = () => {
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const requestedCourseId = searchParams.get("courseId");

    const [courses, setCourses] = useState([]);
    const [selectedCourseId, setSelectedCourseId] = useState(requestedCourseId || "");
    const [studentFilter, setStudentFilter] = useState("all");
    const [studentSearch, setStudentSearch] = useState("");

    const [loading, setLoading] = useState(true);
    const [reviewingKey, setReviewingKey] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const response = await API.get("/courses");
                const allCourses = response.data.courses || [];
                const currentUserId = user?._id || user?.id;

                const instructorCourses = allCourses.filter((course) => {
                    const instructorId =
                        typeof course.instructor === "object"
                            ? course.instructor?._id
                            : course.instructor;
                    return Boolean(currentUserId && instructorId === currentUserId);
                });

                setCourses(instructorCourses);

                if (instructorCourses.length > 0) {
                    setSelectedCourseId((prev) => {
                        if (prev && instructorCourses.some((c) => c._id === prev)) {
                            return prev;
                        }
                        if (
                            requestedCourseId &&
                            instructorCourses.some((c) => c._id === requestedCourseId)
                        ) {
                            return requestedCourseId;
                        }
                        return instructorCourses[0]._id;
                    });
                }
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load course students."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchCourses();
    }, [user?._id, user?.id, requestedCourseId]);

    const handleReviewEnrollment = async (courseId, student, status) => {
        const studentId = typeof student === "object" ? student._id : student;
        const key = `${courseId}-${studentId}`;
        setReviewingKey(key);
        setMessage("");
        setError("");

        try {
            const response = await API.patch(
                `/courses/${courseId}/enrollments/${studentId}`,
                { status }
            );

            setCourses((prev) =>
                prev.map((course) => {
                    if (course._id !== courseId) return course;

                    const updatedPending = (course.pendingEnrollments || []).filter((item) => {
                        const itemId = typeof item === "object" ? item._id : item;
                        return String(itemId) !== String(studentId);
                    });

                    const alreadyEnrolled = (course.enrolledStudents || []).some((item) => {
                        const itemId = typeof item === "object" ? item._id : item;
                        return String(itemId) === String(studentId);
                    });

                    const studentObj =
                        typeof student === "object"
                            ? student
                            : { _id: studentId, name: "Student", email: "-" };

                    return {
                        ...course,
                        pendingEnrollments: updatedPending,
                        enrolledStudents:
                            status === "approved" && !alreadyEnrolled
                                ? [...(course.enrolledStudents || []), studentObj]
                                : course.enrolledStudents
                    };
                })
            );

            setMessage(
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

    const handleRemoveStudent = async (courseId, studentId, studentName) => {
        if (!window.confirm(`Remove ${studentName} from this course?`)) return;

        const key = `${courseId}-${studentId}`;
        setReviewingKey(key);
        setMessage("");
        setError("");

        try {
            const response = await API.delete(
                `/courses/${courseId}/enrollments/${studentId}`
            );

            setCourses((prev) =>
                prev.map((course) =>
                    course._id === courseId
                        ? {
                            ...course,
                            enrolledStudents: (course.enrolledStudents || []).filter((item) => {
                                const itemId = typeof item === "object" ? item._id : item;
                                return String(itemId) !== String(studentId);
                            })
                        }
                        : course
                )
            );

            setMessage(
                response.data.message || "Student removed from course."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to remove student from course."
            );
        } finally {
            setReviewingKey("");
        }
    };

    const activeCourse =
        courses.find((course) => course._id === selectedCourseId) || courses[0] || null;

    const activeEnrolledList = (activeCourse?.enrolledStudents || [])
        .filter((s) => s && typeof s === "object")
        .map((s) => ({ ...s, status: "enrolled" }));

    const activePendingList = (activeCourse?.pendingEnrollments || [])
        .filter((s) => s && typeof s === "object")
        .map((s) => ({ ...s, status: "pending" }));

    const totalPendingAll = courses.reduce(
        (sum, course) => sum + (course.pendingEnrollments?.length || 0),
        0
    );

    const combinedStudents = [...activePendingList, ...activeEnrolledList];
    const filteredStudents = combinedStudents.filter((student) => {
        const matchesStatus = studentFilter === "all" || student.status === studentFilter;
        const q = studentSearch.trim().toLowerCase();
        const matchesQuery =
            !q ||
            (student.name || "").toLowerCase().includes(q) ||
            (student.email || "").toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
    });

    return (
        <AppLayout
            breadcrumb="Instructor / Course Students"
            title="Enrolled Students & Requests"
            subtitle="Select a course to see enrolled student counts, student details, and approve or reject requests."
        >
            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            {loading ? (
                <section className="courses-section">
                    <p className="helper-text">Loading courses and students...</p>
                </section>
            ) : courses.length === 0 ? (
                <section className="courses-section">
                    <div className="instructor-empty-state">
                        <h3>No courses created yet</h3>
                        <p>Create a course from your dashboard to manage enrolled students and requests.</p>
                    </div>
                </section>
            ) : (
                <>
                    {/* Course Selector Cards */}
                    <section className="courses-section">
                        <div className="courses-heading">
                            <div>
                                <h2>Select a Course</h2>
                                <p>Switch between your courses to inspect their student rosters.</p>
                            </div>
                            <span className="status-pill status-pending">
                                {totalPendingAll} Total Pending
                            </span>
                        </div>

                        <div className="course-roster-tabs">
                            {courses.map((course) => {
                                const eCount = course.enrolledStudents?.length || 0;
                                const pCount = course.pendingEnrollments?.length || 0;
                                const isActive = activeCourse?._id === course._id;

                                return (
                                    <button
                                        key={course._id}
                                        type="button"
                                        className={`course-roster-tab ${isActive ? "active" : ""}`}
                                        onClick={() => {
                                            setSelectedCourseId(course._id);
                                            setStudentFilter("all");
                                        }}
                                    >
                                        <strong>{course.title}</strong>
                                        <div className="course-roster-badges">
                                            <span className="status-pill status-approved">
                                                {eCount} Enrolled
                                            </span>
                                            <span className="status-pill status-pending">
                                                {pCount} Pending
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {activeCourse && (
                        <>
                            {/* KPI Row for Selected Course */}
                            <section className="dashboard-stats">
                                <div className="stat-card">
                                    <h3>{activeEnrolledList.length}</h3>
                                    <p>Enrolled Students</p>
                                </div>
                                <div className="stat-card">
                                    <h3>{activePendingList.length}</h3>
                                    <p>Pending Requests</p>
                                </div>
                                <div className="stat-card">
                                    <h3>{combinedStudents.length}</h3>
                                    <p>Total Listed</p>
                                </div>
                            </section>

                            {/* Student Roster Table */}
                            <section className="courses-section">
                                <div className="courses-heading">
                                    <div>
                                        <h2>{activeCourse.title} — Student Roster</h2>
                                        <p>Approve or reject pending requests, or remove enrolled students.</p>
                                    </div>
                                    <span className="status-pill status-in_progress">
                                        {filteredStudents.length} Shown
                                    </span>
                                </div>

                                <div className="course-roster-body">
                                    <div className="roster-filters-row">
                                        <input
                                            type="search"
                                            className="roster-search"
                                            placeholder={`Search students in ${activeCourse.title}...`}
                                            value={studentSearch}
                                            onChange={(e) => setStudentSearch(e.target.value)}
                                        />
                                        <div className="filter-pills-row" style={{ marginBottom: 0 }}>
                                            {[
                                                { id: "all", label: `All (${combinedStudents.length})` },
                                                { id: "pending", label: `Pending (${activePendingList.length})` },
                                                { id: "enrolled", label: `Enrolled (${activeEnrolledList.length})` }
                                            ].map((pill) => (
                                                <button
                                                    key={pill.id}
                                                    type="button"
                                                    className={`filter-pill ${studentFilter === pill.id ? "active" : ""}`}
                                                    onClick={() => setStudentFilter(pill.id)}
                                                >
                                                    {pill.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {filteredStudents.length === 0 ? (
                                        <p className="helper-text">
                                            No matching students for this course filter.
                                        </p>
                                    ) : (
                                        <div className="admin-table-container">
                                            <table className="admin-users-table">
                                                <thead>
                                                    <tr>
                                                        <th>Student</th>
                                                        <th>Email Address</th>
                                                        <th>Status</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredStudents.map((student) => {
                                                        const key = `${activeCourse._id}-${student._id}`;
                                                        const isBusy = reviewingKey === key;

                                                        return (
                                                            <tr key={key}>
                                                                <td>
                                                                    <div className="roster-student-cell">
                                                                        <span className="roster-avatar">
                                                                            {getInitials(student.name)}
                                                                        </span>
                                                                        <strong>{student.name}</strong>
                                                                    </div>
                                                                </td>
                                                                <td>{student.email}</td>
                                                                <td>
                                                                    <span
                                                                        className={`status-pill ${
                                                                            student.status === "enrolled"
                                                                                ? "status-approved"
                                                                                : "status-pending"
                                                                        }`}
                                                                    >
                                                                        {student.status === "enrolled"
                                                                            ? "Enrolled"
                                                                            : "Pending"}
                                                                    </span>
                                                                </td>
                                                                <td>
                                                                    {student.status === "pending" ? (
                                                                        <div className="card-actions-row" style={{ marginTop: 0 }}>
                                                                            <button
                                                                                type="button"
                                                                                className="btn-primary-sm"
                                                                                disabled={isBusy}
                                                                                onClick={() =>
                                                                                    handleReviewEnrollment(
                                                                                        activeCourse._id,
                                                                                        student,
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
                                                                                        activeCourse._id,
                                                                                        student,
                                                                                        "rejected"
                                                                                    )
                                                                                }
                                                                            >
                                                                                Reject
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="card-actions-row" style={{ marginTop: 0 }}>
                                                                            <span className="status-pill status-approved">
                                                                                Approved
                                                                            </span>
                                                                            <button
                                                                                type="button"
                                                                                className="btn-danger-sm"
                                                                                disabled={isBusy}
                                                                                onClick={() =>
                                                                                    handleRemoveStudent(
                                                                                        activeCourse._id,
                                                                                        student._id,
                                                                                        student.name
                                                                                    )
                                                                                }
                                                                            >
                                                                                Remove
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </section>
                        </>
                    )}
                </>
            )}
        </AppLayout>
    );
};

export default InstructorStudents;
