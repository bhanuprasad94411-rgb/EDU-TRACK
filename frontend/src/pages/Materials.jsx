
import { useCallback, useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import MaterialPreview from "../components/MaterialPreview";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/materials.css";

const Materials = () => {
    const { user } = useAuth();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [materials, setMaterials] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [typeFilter, setTypeFilter] = useState("All");
    const [previewId, setPreviewId] = useState(null);
    const [editingMaterialId, setEditingMaterialId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [materialData, setMaterialData] = useState({
        title: "",
        description: "",
        type: "PDF",
        resourceUrl: ""
    });

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const response = await API.get("/courses");
                const allCourses = response.data.courses || [];
                const ownCourses = allCourses.filter((course) => {
                    const instructorId =
                        typeof course.instructor === "object"
                            ? course.instructor?._id
                            : course.instructor;
                    return currentUserId && instructorId === currentUserId;
                });
                setCourses(ownCourses);
                if (ownCourses.length > 0) {
                    setSelectedCourse(ownCourses[0]._id);
                }
          } catch {
              setError("Unable to load courses");
          } finally {
                setLoading(false);
            }
        };

        fetchCourses();
    }, [currentUserId]);

    const fetchMaterials = useCallback(async (courseId) => {
        if (!courseId) return;

        try {
            const response = await API.get(`/materials/${courseId}`);
            setMaterials(response.data.materials || []);
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load learning materials"
            );
            setMaterials([]);
        }
    }, []);

    useEffect(() => {
        if (!selectedCourse) return;

        let active = true;
        const loadMaterials = async () => {
            try {
                const response = await API.get(`/materials/${selectedCourse}`);
                if (!active) return;
                setMaterials(response.data.materials || []);
                setError("");
            } catch (err) {
                if (!active) return;
                setError(
                    err.response?.data?.message ||
                    "Unable to load learning materials"
                );
                setMaterials([]);
            }
        };

        loadMaterials();
        return () => {
            active = false;
        };
    }, [selectedCourse]);

    const handleCourseChange = (courseId) => {
        setSelectedCourse(courseId);
        setSearchQuery("");
        setTypeFilter("All");
        setMessage("");
        setError("");
        setMaterials([]);
    };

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

    const handleDeleteMaterial = async (materialId) => {
        if (!window.confirm("Delete this learning material?")) return;
        setMessage("");
        setError("");

        try {
            await API.delete(`/materials/${materialId}`);
            setMessage("Learning material deleted successfully!");
            setMaterials((prev) => prev.filter((item) => item._id !== materialId));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete learning material"
            );
        }
    };

    const handleAddMaterial = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        try {
            if (editingMaterialId) {
                await API.put(`/materials/${editingMaterialId}`, materialData);
                setMessage("Learning material updated successfully!");
                setEditingMaterialId(null);
            } else {
                await API.post("/materials", {
                    ...materialData,
                    courseId: selectedCourse
                });
                setMessage("Learning material added successfully!");
            }

            setMaterialData({
                title: "",
                description: "",
                type: "PDF",
                resourceUrl: ""
            });

            fetchMaterials(selectedCourse);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                (editingMaterialId
                    ? "Unable to update learning material"
                    : "Unable to add learning material")
            );
        }
    };

    const handleEditMaterial = (material) => {
        setEditingMaterialId(material._id);
        setMaterialData({
            title: material.title || "",
            description: material.description || "",
            type: material.type || "PDF",
            resourceUrl: material.resourceUrl || ""
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleCancelEdit = () => {
        setEditingMaterialId(null);
        setMaterialData({
            title: "",
            description: "",
            type: "PDF",
            resourceUrl: ""
        });
    };

    if (loading) {
        return (
            <AppLayout
                breadcrumb="Instructor / Learning Materials"
                title="Learning Materials"
            >
                <div className="courses-section">
                    <p className="helper-text">Loading courses...</p>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout
            breadcrumb="Instructor / Learning Materials"
            title="Learning Materials"
            subtitle="Add and manage notes, PDFs, videos, and links for your courses."
        >

            {message && (
                <p className="success-message">{message}</p>
            )}

            {error && (
                <p className="error-message">{error}</p>
            )}

            <section className="courses-section">

                <h2>Select Course</h2>

                <select
                    value={selectedCourse}
                    onChange={(e) => handleCourseChange(e.target.value)}
                >
                    <option value="">Choose a course</option>

                    {courses.map((course) => (
                        <option key={course._id} value={course._id}>
                            {course.title}
                        </option>
                    ))}
                </select>

            </section>

            {selectedCourse && (
                <>
                    <section className="courses-section material-form-section">

                        <h2>
                            {editingMaterialId
                                ? "Edit Learning Material"
                                : "Add Learning Material"}
                        </h2>

                        <form
                            className="course-form"
                            onSubmit={handleAddMaterial}
                        >

                            <input
                                type="text"
                                placeholder="Material Title"
                                value={materialData.title}
                                onChange={(e) =>
                                    setMaterialData({
                                        ...materialData,
                                        title: e.target.value
                                    })
                                }
                                required
                            />

                            <textarea
                                placeholder="Material Description"
                                value={materialData.description}
                                onChange={(e) =>
                                    setMaterialData({
                                        ...materialData,
                                        description: e.target.value
                                    })
                                }
                                required
                            />

                            <select
                                value={materialData.type}
                                onChange={(e) =>
                                    setMaterialData({
                                        ...materialData,
                                        type: e.target.value
                                    })
                                }
                            >
                                <option value="PDF">PDF</option>
                                <option value="Video">Video</option>
                                <option value="Link">Link</option>
                                <option value="Document">Document</option>
                            </select>

                            <input
                                type="url"
                                placeholder={
                                    materialData.type === "Video"
                                        ? "YouTube link or direct .mp4 video URL"
                                        : "Direct PDF URL, Google Drive share link, or web URL"
                                }
                                value={materialData.resourceUrl}
                                onChange={(e) =>
                                    setMaterialData({
                                        ...materialData,
                                        resourceUrl: e.target.value
                                    })
                                }
                                required
                            />

                            <p className="helper-text">
                                Tip: Paste a direct PDF link, Google Drive link, YouTube URL, or direct <code>.mp4</code> link for inline student preview.
                            </p>

                            <div className="course-form-actions">
                                <button type="submit">
                                    {editingMaterialId
                                        ? "Save Changes"
                                        : "Add Material"}
                                </button>
                                {editingMaterialId && (
                                    <button
                                        type="button"
                                        onClick={handleCancelEdit}
                                    >
                                        Cancel Edit
                                    </button>
                                )}
                            </div>

                        </form>

                    </section>

                    <section className="courses-section">

                        <div className="courses-heading">
                            <div>
                                <h2>Available Materials ({filteredMaterials.length})</h2>
                                <p>Search by title or description, or filter by material type.</p>
                            </div>
                        </div>

                        {materials.length > 0 && (
                            <>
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
                            <p>No materials available for this course.</p>
                        ) : filteredMaterials.length === 0 ? (
                            <p className="helper-text">No materials match your search or filter.</p>
                        ) : (
                            <div className="course-grid">

                                {filteredMaterials.map((material) => (
                                    <div
                                        className="course-card"
                                        key={material._id}
                                    >
                                        <h3>{material.title}</h3>

                                        <p>{material.description}</p>

                                        <span>{material.type}</span>

                                        <p>
                                            Uploaded by:{" "}
                                            {material.uploadedBy?.name || "Instructor"}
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
                                            <button
                                                type="button"
                                                className="btn-secondary-sm"
                                                onClick={() =>
                                                    handleEditMaterial(material)
                                                }
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-danger-sm"
                                                onClick={() =>
                                                    handleDeleteMaterial(material._id)
                                                }
                                            >
                                                Delete
                                            </button>
                                        </div>

                                        {previewId === material._id && (
                                            <MaterialPreview material={material} />
                                        )}
                                    </div>
                                ))}

                            </div>
                        )}

                    </section>
                </>
            )}

        </AppLayout>
    );
};

export default Materials;
