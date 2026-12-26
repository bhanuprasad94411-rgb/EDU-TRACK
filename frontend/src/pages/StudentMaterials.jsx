
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import MaterialPreview from "../components/MaterialPreview";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/materials.css";

const StudentMaterials = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [materials, setMaterials] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");
    const [completedIds, setCompletedIds] = useState([]);
    const [previewId, setPreviewId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchEnrolledCourses = async () => {
            try {
                const response = await API.get("/courses");

                const allCourses = response.data.courses || [];

                const enrolledCourses = allCourses.filter((course) =>
                    course.enrolledStudents?.some((student) => {
                        const studentId =
                            typeof student === "string"
                                ? student
                                : student._id;

                        return currentUserId && studentId === currentUserId;
                    })
                );

                setCourses(enrolledCourses);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load enrolled courses"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchEnrolledCourses();
    }, [currentUserId]);

    const getProgressKey = (courseId) =>
        `edutrack_completed_materials_${currentUserId || "guest"}_${courseId}`;

    const handleCourseChange = async (courseId) => {
        setSelectedCourse(courseId);
        setMaterials([]);
        setSearchQuery("");
        setTypeFilter("All");
        setError("");

        if (!courseId) {
            setCompletedIds([]);
            return;
        }

        try {
            const saved = localStorage.getItem(getProgressKey(courseId));
            setCompletedIds(saved ? JSON.parse(saved) : []);
        } catch {
            setCompletedIds([]);
        }

        try {
            const response = await API.get(`/materials/${courseId}`);
            setMaterials(response.data.materials || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load learning materials"
            );
        }
    };

    const toggleMaterialCompleted = (materialId) => {
        if (!selectedCourse) return;
        setCompletedIds((prev) => {
            const next = prev.includes(materialId)
                ? prev.filter((id) => id !== materialId)
                : [...prev, materialId];
            try {
                localStorage.setItem(getProgressKey(selectedCourse), JSON.stringify(next));
            } catch {
                // Ignore storage quota errors
            }
            return next;
        });
    };

    const completedCount = materials.filter((m) => completedIds.includes(m._id)).length;
    const completionPercent = materials.length > 0
        ? Math.round((completedCount / materials.length) * 100)
        : 0;

    const filteredMaterials = materials.filter((material) => {
        const matchesType =
            typeFilter === "All" || material.type === typeFilter;
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
            !query ||
            (material.title || "").toLowerCase().includes(query) ||
            (material.description || "").toLowerCase().includes(query);
        return matchesType && matchesSearch;
    });

    if (loading) {
        return (
            <AppLayout
                breadcrumb="Student / Learning Materials"
                title="Learning Materials"
            >
                <div className="courses-section">
                    <p className="helper-text">Loading learning materials...</p>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout
            breadcrumb="Student / Learning Materials"
            title="Learning Materials"
            subtitle="Access notes, PDFs, videos, and resources for your enrolled courses."
        >

            {error && (
                <p className="error-message">{error}</p>
            )}

            <section className="courses-section">
                <h2>My Enrolled Courses</h2>

                {courses.length === 0 ? (
                    <div>
                        <p>
                            You are not enrolled in any courses yet.
                        </p>
                        <button
                            type="button"
                            className="btn-primary-sm"
                            style={{ marginTop: "12px" }}
                            onClick={() => navigate("/student/courses")}
                        >
                            Browse & Enroll in Courses →
                        </button>
                    </div>
                ) : (
                    <select
                        value={selectedCourse}
                        onChange={(e) =>
                            handleCourseChange(e.target.value)
                        }
                    >
                        <option value="">Choose a course</option>

                        {courses.map((course) => (
                            <option
                                key={course._id}
                                value={course._id}
                            >
                                {course.title}
                            </option>
                        ))}
                    </select>
                )}
            </section>

            {selectedCourse && (
                <section className="courses-section">
                    <div className="courses-heading">
                        <div>
                            <h2>Available Learning Materials ({filteredMaterials.length})</h2>
                            <p>Search by topic, filter by type, and check off completed materials.</p>
                        </div>
                        {materials.length > 0 && (
                            <span className="status-pill status-approved">
                                {completedCount} / {materials.length} completed ({completionPercent}%)
                            </span>
                        )}
                    </div>

                    {materials.length > 0 && (
                        <>
                            <div
                                className="et-progress-track"
                                style={{ marginTop: 0, marginBottom: "16px", height: "10px" }}
                            >
                                <div
                                    className={`et-progress-fill ${
                                        completionPercent >= 75
                                            ? "good"
                                            : completionPercent >= 40
                                                ? "mid"
                                                : "weak"
                                    }`}
                                    style={{ width: `${completionPercent}%` }}
                                />
                            </div>

                            <div className="admin-filters" style={{ marginBottom: "12px" }}>
                                <input
                                    type="text"
                                    placeholder="Search materials by title or description..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>

                            <div className="filter-pills-row">
                                {["All", "PDF", "Video", "Link", "Document"].map((type) => (
                                    <button
                                        key={type}
                                        type="button"
                                        className={`filter-pill ${typeFilter === type ? "active" : ""}`}
                                        onClick={() => setTypeFilter(type)}
                                    >
                                        {type}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}

                    {materials.length === 0 ? (
                        <p>
                            No learning materials available for this course.
                        </p>
                    ) : filteredMaterials.length === 0 ? (
                        <p className="helper-text">
                            No learning materials match your search or filter.
                        </p>
                    ) : (
                        <div className="course-grid">
                            {filteredMaterials.map((material) => {
                                const isDone = completedIds.includes(material._id);
                                return (
                                <div
                                    className="course-card"
                                    key={material._id}
                                    style={
                                        isDone
                                            ? { borderColor: "#38bdf8", background: "#f0f9ff" }
                                            : undefined
                                    }
                                >
                                    <label
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "8px",
                                            fontSize: "12px",
                                            fontWeight: 600,
                                            cursor: "pointer",
                                            color: isDone ? "#0369a1" : "var(--et-muted)"
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isDone}
                                            onChange={() => toggleMaterialCompleted(material._id)}
                                            style={{ width: "16px", height: "16px", accentColor: "var(--et-primary)" }}
                                        />
                                        {isDone ? "Completed" : "Mark as completed"}
                                    </label>

                                    <h3>{material.title}</h3>

                                    <p>{material.description}</p>

                                    <span>{material.type}</span>

                                    <p>
                                        Uploaded by:{" "}
                                        {material.uploadedBy?.name ||
                                            "Instructor"}
                                    </p>

                                    <div className="card-actions-row">
                                        <button
                                            type="button"
                                            className="btn-primary-sm"
                                            onClick={() =>
                                                setPreviewId(
                                                    previewId === material._id
                                                        ? null
                                                        : material._id
                                                )
                                            }
                                        >
                                            {previewId === material._id
                                                ? "Hide Preview"
                                                : "Preview"}
                                        </button>
                                        <a
                                            href={material.resourceUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            Open Material ↗
                                        </a>
                                    </div>

                                    {previewId === material._id && (
                                        <MaterialPreview material={material} />
                                    )}
                                </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

        </AppLayout>
    );
};

export default StudentMaterials;
