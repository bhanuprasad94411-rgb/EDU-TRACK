import { useState } from "react";
import AppLayout from "../components/AppLayout";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import "../styles/profile.css";

const getInitials = (name = "U") =>
    name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("") || "U";

const formatDisplayDate = (date = new Date()) => {
    const day = date.getDate();
    const suffix =
        day >= 11 && day <= 13
            ? "th"
            : day % 10 === 1
                ? "st"
                : day % 10 === 2
                    ? "nd"
                    : day % 10 === 3
                        ? "rd"
                        : "th";
    const month = date.toLocaleString("en-US", { month: "long" });
    return `${day}${suffix} ${month} ${date.getFullYear()}`;
};

const Profile = () => {
    const { user, updateUser } = useAuth();

    const [name, setName] = useState(user?.name || "");
    const [email, setEmail] = useState(user?.email || "");
    const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
    const [githubUrl, setGithubUrl] = useState(user?.githubUrl || "");
    const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedinUrl || "");

    const [picNotice, setPicNotice] = useState("");
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);

    const roleLabel = user?.role
        ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
        : "User";
    const isStudent = user?.role === "student";

    const handlePicSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setProfileError("");
        if (!file.type.startsWith("image/")) {
            setProfileError("Please select a valid image file (JPG, PNG, or WebP).");
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setProfileError("Profile picture must be smaller than 2 MB.");
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            setAvatarUrl(String(reader.result || ""));
            setPicNotice("Photo selected — click Save Changes to update your profile.");
        };
        reader.readAsDataURL(file);
    };

    const handleRemovePic = () => {
        setAvatarUrl("");
        setPicNotice("Photo removed — click Save Changes to apply.");
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setProfileError("");
        setProfileMessage("");
        setSavingProfile(true);

        try {
            const payload = {
                name,
                email,
                avatarUrl,
                ...(isStudent && { githubUrl, linkedinUrl })
            };

            const response = await API.put("/auth/profile", payload);

            if (response.data.user) {
                updateUser(response.data.user);
            }
            setPicNotice("");
            setProfileMessage(response.data.message || "Profile updated successfully!");
        } catch (err) {
            setProfileError(
                err.response?.data?.message || "Unable to update profile."
            );
        } finally {
            setSavingProfile(false);
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        setPasswordError("");
        setPasswordMessage("");

        if (newPassword !== confirmPassword) {
            setPasswordError("New passwords do not match.");
            return;
        }

        setSavingPassword(true);

        try {
            const response = await API.put("/auth/password", {
                currentPassword,
                newPassword
            });

            setPasswordMessage(response.data.message || "Password updated successfully!");
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
        } catch (err) {
            setPasswordError(
                err.response?.data?.message || "Unable to update password."
            );
        } finally {
            setSavingPassword(false);
        }
    };

    return (
        <AppLayout
            breadcrumb={`${roleLabel} / Profile`}
            title="My Profile"
            subtitle={
                isStudent
                    ? "Manage your profile picture, personal details, social links, and password."
                    : "Manage your profile picture, personal details, and password."
            }
        >
            {/* Clean After-Upload Profile Header Card */}
            <section className="profile-hero">
                <div className="profile-hero-left">
                    <label
                        htmlFor="profile-pic-input"
                        className="profile-avatar-lg"
                        title="Click to upload or change photo"
                    >
                        {avatarUrl ? (
                            <img src={avatarUrl} alt={name || "Profile"} />
                        ) : (
                            getInitials(name || user?.name)
                        )}
                    </label>
                    <input
                        id="profile-pic-input"
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={handlePicSelect}
                    />

                    <div className="profile-hero-info">
                        <h2>{user?.name || name || "User"}</h2>
                        <div className="profile-hero-role-line">
                            {roleLabel} · {user?.email || email}
                        </div>
                        <div className="profile-hero-date">
                            {formatDisplayDate()}
                        </div>

                        {isStudent && (user?.githubUrl || user?.linkedinUrl) && (
                            <div className="profile-social-links">
                                {user?.githubUrl && (
                                    <a
                                        href={user.githubUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="profile-social-pill"
                                    >
                                        GitHub ↗
                                    </a>
                                )}
                                {user?.linkedinUrl && (
                                    <a
                                        href={user.linkedinUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="profile-social-pill"
                                    >
                                        LinkedIn ↗
                                    </a>
                                )}
                            </div>
                        )}

                        {picNotice && (
                            <p className="profile-pic-notice">{picNotice}</p>
                        )}
                    </div>
                </div>

                <div className="profile-right-actions">
                    <label htmlFor="profile-pic-input" className="btn-secondary-sm">
                        {avatarUrl ? "Change Photo" : "Upload Photo"}
                    </label>
                    {avatarUrl && (
                        <button
                            type="button"
                            className="btn-danger-sm"
                            onClick={handleRemovePic}
                        >
                            Remove
                        </button>
                    )}
                </div>
            </section>

            {/* Forms Grid */}
            <div className="profile-forms-grid">
                <form className="profile-form-card" onSubmit={handleSaveProfile}>
                    <div>
                        <h3>Personal Information</h3>
                        <p className="helper-text">
                            {isStudent
                                ? "Update your name, email, and social profiles."
                                : "Update your name and email address."}
                        </p>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-name">Full Name</label>
                        <input
                            id="profile-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-email">Email Address</label>
                        <input
                            id="profile-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    {isStudent && (
                        <>
                            <div className="profile-field">
                                <label htmlFor="profile-github">
                                    GitHub URL <span>(optional)</span>
                                </label>
                                <input
                                    id="profile-github"
                                    type="url"
                                    placeholder="https://github.com/username"
                                    value={githubUrl}
                                    onChange={(e) => setGithubUrl(e.target.value)}
                                />
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-linkedin">
                                    LinkedIn URL <span>(optional)</span>
                                </label>
                                <input
                                    id="profile-linkedin"
                                    type="url"
                                    placeholder="https://linkedin.com/in/username"
                                    value={linkedinUrl}
                                    onChange={(e) => setLinkedinUrl(e.target.value)}
                                />
                            </div>
                        </>
                    )}

                    <div className="profile-field">
                        <label htmlFor="profile-role">Account Role</label>
                        <input
                            id="profile-role"
                            type="text"
                            value={roleLabel}
                            disabled
                        />
                    </div>

                    {profileError && <p className="error-message">{profileError}</p>}
                    {profileMessage && <p className="success-message">{profileMessage}</p>}

                    <div>
                        <button
                            type="submit"
                            className="btn-primary-sm"
                            disabled={savingProfile}
                        >
                            {savingProfile ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                </form>

                <form className="profile-form-card" onSubmit={handleChangePassword}>
                    <div>
                        <h3>Change Password</h3>
                        <p className="helper-text">Use at least 8 characters to keep your account secure.</p>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="current-password">Current Password</label>
                        <input
                            id="current-password"
                            type="password"
                            placeholder="Enter current password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label htmlFor="new-password">New Password</label>
                        <input
                            id="new-password"
                            type="password"
                            placeholder="At least 8 characters"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            minLength={8}
                            required
                        />
                    </div>

                    <div className="profile-field">
                        <label htmlFor="confirm-password">Confirm New Password</label>
                        <input
                            id="confirm-password"
                            type="password"
                            placeholder="Re-enter new password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            minLength={8}
                            required
                        />
                    </div>

                    {passwordError && <p className="error-message">{passwordError}</p>}
                    {passwordMessage && <p className="success-message">{passwordMessage}</p>}

                    <div>
                        <button
                            type="submit"
                            className="btn-primary-sm"
                            disabled={savingPassword}
                        >
                            {savingPassword ? "Updating..." : "Update Password"}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
};

export default Profile;
