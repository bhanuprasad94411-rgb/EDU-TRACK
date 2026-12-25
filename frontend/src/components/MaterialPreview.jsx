import "../styles/materials.css";

const getYouTubeEmbedUrl = (url = "") => {
    try {
        const parsed = new URL(url);
        if (parsed.hostname.includes("youtu.be")) {
            const id = parsed.pathname.slice(1);
            return id ? `https://www.youtube.com/embed/${id}` : null;
        }
        if (parsed.hostname.includes("youtube.com")) {
            const v = parsed.searchParams.get("v");
            if (v) return `https://www.youtube.com/embed/${v}`;
            if (parsed.pathname.startsWith("/embed/")) return url;
            if (parsed.pathname.startsWith("/shorts/")) {
                const id = parsed.pathname.split("/shorts/")[1];
                return id ? `https://www.youtube.com/embed/${id}` : null;
            }
        }
    } catch {
        return null;
    }
    return null;
};

const getGoogleDrivePreviewUrl = (url = "") => {
    try {
        const parsed = new URL(url);
        if (!parsed.hostname.includes("drive.google.com")) return null;
        const match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
        if (match?.[1]) {
            return `https://drive.google.com/file/d/${match[1]}/preview`;
        }
    } catch {
        return null;
    }
    return null;
};

const isDirectVideoUrl = (url = "") => /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

const isPlaceholderUrl = (url = "") => {
    try {
        const host = new URL(url).hostname.toLowerCase();
        return host === "example.com" || host === "www.example.com";
    } catch {
        return false;
    }
};

const MaterialPreview = ({ material }) => {
    const url = material?.resourceUrl || "";
    const type = material?.type || "";

    if (!url) {
        return <p className="error-message">No resource URL configured for this material.</p>;
    }

    if (isPlaceholderUrl(url)) {
        return (
            <div className="material-warning-box">
                <strong>Placeholder URL detected:</strong> <code>{url}</code> is a demo link and does not contain real notes.
                Please replace it with a real PDF, Google Drive, or YouTube link.
            </div>
        );
    }

    const ytUrl = getYouTubeEmbedUrl(url);
    if (ytUrl) {
        return (
            <div className="material-embed-frame">
                <iframe
                    src={ytUrl}
                    title={material.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                />
            </div>
        );
    }

    if (isDirectVideoUrl(url)) {
        return (
            <video className="material-video-player" controls preload="metadata">
                <source src={url} />
                Your browser does not support inline video playback.
            </video>
        );
    }

    const driveUrl = getGoogleDrivePreviewUrl(url);
    if (driveUrl) {
        return (
            <div className="material-embed-frame material-pdf-frame">
                <iframe src={driveUrl} title={material.title} />
            </div>
        );
    }

    if (type === "PDF" || /\.pdf(\?.*)?$/i.test(url)) {
        return (
            <div className="material-embed-frame material-pdf-frame">
                <iframe src={url} title={material.title} />
            </div>
        );
    }

    return (
        <p className="helper-text">
            Inline preview is not available for this link type. Use <strong>Open Material</strong> to view it in a new tab.
        </p>
    );
};

export default MaterialPreview;
