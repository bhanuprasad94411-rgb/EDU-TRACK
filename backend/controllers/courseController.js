
const Course = require("../models/Course");

// 1. CREATE COURSE (Instructor only)
const createCourse = async (req, res) => {
    try {
        console.log("Received request body:", req.body);
        const { title, description, category, level } = req.body;

        if (!title || !description || !category) {
            return res.status(400).json({
                success: false,
                message: "Please provide title, description and category"
            });
        }

        const course = await Course.create({
            title,
            description,
            category,
            level,
            instructor: req.user.id
        });

        res.status(201).json({
            success: true,
            message: "Course created successfully",
            course
        });

   } catch (error) {
    console.error("Course creation error:", error);

    res.status(500).json({
        success: false,
        message: "Unable to create course",
        error: error.message
    });
}
};

// 2. GET ALL ACTIVE COURSES
const getAllCourses = async (req, res) => {
    try {
        const courses = await Course.find({ isActive: true })
            .populate("instructor", "name email")
            .populate("enrolledStudents", "name email")
            .populate("pendingEnrollments", "name email");

        res.status(200).json({
            success: true,
            count: courses.length,
            courses
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to fetch courses"
        });
    }
};

// 3. STUDENT REQUESTS ENROLLMENT IN COURSE (requires instructor approval)
const enrollCourse = async (req, res) => {
    try {
        const course = await Course.findOne({
            _id: req.params.courseId,
            isActive: true
        });

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        const studentId = req.user.id;

        // Prevent duplicate enrollment
        if (course.enrolledStudents.some(
            id => id.toString() === studentId
        )) {
            return res.status(409).json({
                success: false,
                message: "Already enrolled in this course"
            });
        }

        // Prevent duplicate pending request
        if ((course.pendingEnrollments || []).some(
            id => id.toString() === studentId
        )) {
            return res.status(409).json({
                success: false,
                message: "Enrollment request is already pending instructor approval"
            });
        }

        course.pendingEnrollments.push(studentId);
        await course.save();

        res.status(200).json({
            success: true,
            status: "pending",
            message: "Enrollment request submitted! Waiting for instructor approval."
        });

    } catch (error) {
        console.error("Enroll course error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to submit enrollment request"
        });
    }
};

// 4. INSTRUCTOR VIEWS PENDING ENROLLMENT REQUESTS FOR OWN COURSES
const getEnrollmentRequests = async (req, res) => {
    try {
        const courses = await Course.find({
            instructor: req.user.id,
            isActive: true
        })
            .select("title category level pendingEnrollments enrolledStudents")
            .populate("pendingEnrollments", "name email");

        const requests = [];
        courses.forEach((course) => {
            (course.pendingEnrollments || []).forEach((student) => {
                requests.push({
                    courseId: course._id,
                    courseTitle: course.title,
                    category: course.category,
                    level: course.level,
                    student: {
                        _id: student._id,
                        name: student.name,
                        email: student.email
                    }
                });
            });
        });

        res.status(200).json({
            success: true,
            count: requests.length,
            requests
        });
    } catch (error) {
        console.error("Get enrollment requests error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to fetch enrollment requests"
        });
    }
};

// 5. INSTRUCTOR APPROVES OR REJECTS A STUDENT ENROLLMENT REQUEST
const reviewEnrollmentRequest = async (req, res) => {
    try {
        const { courseId, studentId } = req.params;
        const { status } = req.body;

        if (!["approved", "rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be approved or rejected"
            });
        }

        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can review enrollment requests"
            });
        }

        const isPending = (course.pendingEnrollments || []).some(
            id => id.toString() === studentId
        );

        if (!isPending) {
            return res.status(404).json({
                success: false,
                message: "Pending enrollment request not found"
            });
        }

        // Remove from pending queue
        course.pendingEnrollments = course.pendingEnrollments.filter(
            id => id.toString() !== studentId
        );

        // If approved, add to enrolledStudents (avoid duplicates)
        if (
            status === "approved" &&
            !course.enrolledStudents.some(id => id.toString() === studentId)
        ) {
            course.enrolledStudents.push(studentId);
        }

        await course.save();

        res.status(200).json({
            success: true,
            status,
            message:
                status === "approved"
                    ? "Student enrollment approved!"
                    : "Student enrollment request rejected."
        });
    } catch (error) {
        console.error("Review enrollment error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to review enrollment request"
        });
    }
};

// 6. INSTRUCTOR REMOVES AN ENROLLED STUDENT FROM OWN COURSE
const removeEnrolledStudent = async (req, res) => {
    try {
        const { courseId, studentId } = req.params;
        const course = await Course.findById(courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can remove students"
            });
        }

        const wasEnrolled = course.enrolledStudents.some(
            id => id.toString() === studentId
        );

        if (!wasEnrolled) {
            return res.status(404).json({
                success: false,
                message: "Student is not enrolled in this course"
            });
        }

        course.enrolledStudents = course.enrolledStudents.filter(
            id => id.toString() !== studentId
        );
        await course.save();

        res.status(200).json({
            success: true,
            message: "Student removed from course successfully."
        });
    } catch (error) {
        console.error("Remove enrolled student error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to remove student from course"
        });
    }
};

// 7. UPDATE COURSE (Instructor owns course only)
const updateCourse = async (req, res) => {
    try {
        const { title, description, category, level } = req.body;
        const course = await Course.findById(req.params.courseId);

        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found"
            });
        }

        if (course.instructor.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Only the course instructor can edit this course"
            });
        }

        if (title !== undefined) {
            if (!String(title).trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Course title cannot be empty"
                });
            }
            course.title = String(title).trim();
        }
        if (description !== undefined) {
            if (!String(description).trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Course description cannot be empty"
                });
            }
            course.description = String(description).trim();
        }
        if (category !== undefined) {
            if (!String(category).trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Course category cannot be empty"
                });
            }
            course.category = String(category).trim();
        }
        if (level !== undefined) {
            const validLevels = ["Beginner", "Intermediate", "Advanced"];
            if (!validLevels.includes(level)) {
                return res.status(400).json({
                    success: false,
                    message: "Level must be Beginner, Intermediate, or Advanced"
                });
            }
            course.level = level;
        }

        await course.save();

        const updatedCourse = await Course.findById(course._id)
            .populate("instructor", "name email")
            .populate("enrolledStudents", "name email")
            .populate("pendingEnrollments", "name email");

        res.status(200).json({
            success: true,
            message: "Course updated successfully!",
            course: updatedCourse
        });
    } catch (error) {
        console.error("Update course error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update course"
        });
    }
};

module.exports = {
    createCourse,
    updateCourse,
    getAllCourses,
    enrollCourse,
    getEnrollmentRequests,
    reviewEnrollmentRequest,
    removeEnrolledStudent
};

