const truncateLabel = (label = "", max = 12) =>
    label.length > max ? `${label.slice(0, max - 1)}…` : label;

export const TopicMasteryBarChart = ({ topics = [] }) => {
    if (!Array.isArray(topics) || topics.length === 0) return null;

    const displayed = topics.slice(0, 8);
    const slotWidth = 76;
    const leftPad = 50;
    const rightPad = 24;
    const chartWidth = Math.max(420, leftPad + rightPad + displayed.length * slotWidth);
    const topY = 24;
    const baseY = 186;
    const chartHeight = baseY - topY;
    const passLineY = baseY - chartHeight * 0.5;

    return (
        <div className="et-chart-wrap" style={{ overflowX: "auto" }}>
            <svg
                viewBox={`0 0 ${chartWidth} 222`}
                style={{ width: "100%", minWidth: "340px", height: "auto", display: "block" }}
                role="img"
                aria-label="Topic mastery percentage bar chart with 50% threshold"
            >
                {/* Horizontal grid lines */}
                {[0, 25, 50, 75, 100].map((tick) => {
                    const y = baseY - (tick / 100) * chartHeight;
                    const isPass = tick === 50;
                    return (
                        <g key={tick}>
                            <line
                                x1={leftPad}
                                y1={y}
                                x2={chartWidth - rightPad}
                                y2={y}
                                stroke={isPass ? "#ef4444" : tick === 0 ? "#c7d2fe" : "#e0e7ff"}
                                strokeWidth={isPass ? 1.6 : 1}
                                strokeDasharray={isPass ? "6 4" : undefined}
                            />
                            <text
                                x={leftPad - 8}
                                y={y + 4}
                                textAnchor="end"
                                fontSize="11"
                                fontWeight={isPass ? 700 : 500}
                                fill={isPass ? "#dc2626" : "#64748b"}
                            >
                                {tick}%
                            </text>
                        </g>
                    );
                })}

                {/* Bars */}
                {displayed.map((item, idx) => {
                    const pct = Math.min(100, Math.max(0, Number(item.percentage) || 0));
                    const barHeight = (pct / 100) * chartHeight;
                    const x = leftPad + idx * slotWidth + 16;
                    const y = baseY - barHeight;
                    const barW = slotWidth - 32;
                    const color =
                        pct >= 75 ? "#0ea5e9" : pct >= 50 ? "#6366f1" : "#f43f5e";
                    const textColor =
                        pct >= 75 ? "#0369a1" : pct >= 50 ? "#4f46e5" : "#be123c";

                    return (
                        <g key={item.topic || idx}>
                            <rect
                                x={x}
                                y={y}
                                width={barW}
                                height={Math.max(barHeight, 2)}
                                rx="7"
                                fill={color}
                            />
                            <text
                                x={x + barW / 2}
                                y={Math.max(y - 6, 14)}
                                textAnchor="middle"
                                fontSize="11"
                                fontWeight="700"
                                fill={textColor}
                            >
                                {Math.round(pct)}%
                            </text>
                            <text
                                x={x + barW / 2}
                                y={baseY + 20}
                                textAnchor="middle"
                                fontSize="11"
                                fill="#334155"
                            >
                                {truncateLabel(item.topic, 10)}
                            </text>
                        </g>
                    );
                })}
                {/* Reference note */}
                <text
                    x={chartWidth - rightPad}
                    y={passLineY - 5}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fill="#dc2626"
                >
                    50% pass line
                </text>
            </svg>
        </div>
    );
};

export const PassRateDonutChart = ({ passed = 0, total = 0 }) => {
    const safeTotal = Number(total) || 0;
    const safePassed = Math.min(safeTotal, Math.max(0, Number(passed) || 0));
    const failed = Math.max(0, safeTotal - safePassed);
    const rate = safeTotal > 0 ? Math.round((safePassed / safeTotal) * 100) : 0;

    const r = 56;
    const circ = 2 * Math.PI * r;
    const dash = (rate / 100) * circ;

    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
            <svg
                viewBox="0 0 160 160"
                style={{ width: "148px", height: "148px", display: "block" }}
                role="img"
                aria-label={`Class pass rate ${rate} percent`}
            >
                <circle cx="80" cy="80" r={r} fill="none" stroke="#ffe4e6" strokeWidth="18" />
                <circle
                    cx="80"
                    cy="80"
                    r={r}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="18"
                    strokeDasharray={`${dash} ${circ}`}
                    strokeLinecap="round"
                    transform="rotate(-90 80 80)"
                />
                <text
                    x="80"
                    y="76"
                    textAnchor="middle"
                    fontSize="24"
                    fontWeight="800"
                    fill="#1e1b4b"
                >
                    {rate}%
                </text>
                <text
                    x="80"
                    y="96"
                    textAnchor="middle"
                    fontSize="11"
                    fill="#64748b"
                >
                    {safePassed} / {safeTotal} Passed
                </text>
            </svg>
            <div style={{ display: "flex", gap: "16px", fontSize: "12px", fontWeight: 600 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#6366f1", display: "inline-block" }} />
                    Passed ({safePassed})
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ffe4e6", border: "1px solid #fda4af", display: "inline-block" }} />
                    Revise ({failed})
                </span>
            </div>
        </div>
    );
};
