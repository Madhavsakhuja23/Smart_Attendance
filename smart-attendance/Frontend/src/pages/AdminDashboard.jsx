import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { getAllTeachers, createTeacherAccount, updateTeacherRole, updateTeacherStatus } from "../api/backendApi";
import { useToast } from "../context/ToastContext";
import BrandLogo from "../components/BrandLogo";
import Modal from "../components/Modal";

export default function AdminDashboard({ user }) {
  const { showToast } = useToast();
  const token = sessionStorage.getItem("token");

  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionInProgress, setActionInProgress] = useState("");

  // Create User Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [createData, setCreateData] = useState({
    teacherId: "",
    name: "",
    email: "",
    password: "",
    role: "teacher"
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError("");
      const res = await getAllTeachers(token);
      setTeachers(res.teachers || []);
    } catch (err) {
      setError(err.message || "Failed to load user directory.");
      showToast(err.message || "Failed to load users.", "error");
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Statistics
  const stats = useMemo(() => {
    const total = teachers.length;
    const active = teachers.filter((t) => t.status === "active").length;
    const admins = teachers.filter((t) => t.role === "admin").length;
    const teachersCount = teachers.filter((t) => t.role === "teacher").length;
    const googleConnected = teachers.filter((t) => t.googleConnected).length;
    return { total, active, admins, teachersCount, googleConnected };
  }, [teachers]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return teachers.filter((t) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        t.name?.toLowerCase().includes(q) ||
        t.email?.toLowerCase().includes(q) ||
        t.teacherId?.toLowerCase().includes(q);

      if (!matchSearch) return false;
      if (roleFilter !== "ALL" && t.role !== roleFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      return true;
    });
  }, [teachers, searchQuery, roleFilter, statusFilter]);

  // Role toggle
  const handleToggleRole = async (teacherId, currentRole) => {
    if (teacherId === user?.teacherId) {
      showToast("You cannot demote your own admin account.", "error");
      return;
    }

    const nextRole = currentRole === "admin" ? "teacher" : "admin";

    try {
      const currentToken = sessionStorage.getItem("token") || token;
      setActionInProgress(`role-${teacherId}`);
      await updateTeacherRole(currentToken, teacherId, nextRole);
      setTeachers((prev) =>
        prev.map((t) => (t.teacherId === teacherId ? { ...t, role: nextRole } : t))
      );
      showToast(`User role updated to ${nextRole.toUpperCase()}`, "success");
    } catch (err) {
      showToast(err.message || "Failed to update role.", "error");
    } finally {
      setActionInProgress("");
    }
  };

  // Status toggle (Active / Inactive)
  const handleToggleStatus = async (teacherId, currentStatus) => {
    const nextStatus = currentStatus === "active" ? "inactive" : "active";
    if (teacherId === user?.teacherId) {
      showToast("You cannot deactivate your own active admin account.", "error");
      return;
    }

    try {
      setActionInProgress(`status-${teacherId}`);
      await updateTeacherStatus(token, teacherId, nextStatus);
      setTeachers((prev) =>
        prev.map((t) => (t.teacherId === teacherId ? { ...t, status: nextStatus } : t))
      );
      showToast(`User status set to ${nextStatus.toUpperCase()}`, "success");
    } catch (err) {
      showToast(err.message || "Failed to update status.", "error");
    } finally {
      setActionInProgress("");
    }
  };

  // Open/Close Create Modal
  const handleOpenCreateModal = () => {
    setCreateError("");
    setShowModalPassword(false);
    const randomAccountId = `ACC-${Math.floor(100000 + Math.random() * 900000)}`;
    setCreateData({
      teacherId: randomAccountId,
      name: "",
      email: "",
      password: "",
      role: "teacher"
    });
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    setShowModalPassword(false);
    setCreateError("");
  };

  // Generate secure random 12-char password
  const handleGenerateRandomPassword = () => {
    const uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lowercase = "abcdefghjkmnpqrstuvwxyz";
    const numbers = "23456789";
    const symbols = "!@#$%^&*-_";

    let pwd = "";
    pwd += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
    pwd += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
    pwd += numbers.charAt(Math.floor(Math.random() * numbers.length));
    pwd += symbols.charAt(Math.floor(Math.random() * symbols.length));

    const all = uppercase + lowercase + numbers + symbols;
    for (let i = 4; i < 12; i++) {
      pwd += all.charAt(Math.floor(Math.random() * all.length));
    }

    const generated = pwd.split("").sort(() => 0.5 - Math.random()).join("");
    setCreateData((prev) => ({ ...prev, password: generated }));
    setShowModalPassword(true);
    showToast("Generated secure random password (12 characters)", "info");
  };

  // Create User
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");

    const cleanId = (createData.teacherId || "").trim();
    const cleanName = (createData.name || "").trim();
    const cleanEmail = (createData.email || "").toLowerCase().trim();
    const cleanPassword = (createData.password || "").trim();

    if (!cleanId || !cleanName || !cleanEmail || !cleanPassword) {
      setCreateError("All fields are required.");
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(cleanEmail)) {
      setCreateError("Please enter a valid email address format (e.g. user@university.edu).");
      return;
    }

    if (cleanPassword.length < 8) {
      setCreateError("Password must be at least 8 characters long.");
      return;
    }

    // Client-side duplicate checks against loaded teachers
    const existingId = teachers.find(
      (t) => t.teacherId?.toLowerCase() === cleanId.toLowerCase()
    );
    if (existingId) {
      setCreateError(`Account ID "${cleanId}" is already assigned to ${existingId.name}.`);
      return;
    }

    const existingEmailUser = teachers.find(
      (t) => t.email?.toLowerCase() === cleanEmail
    );
    if (existingEmailUser) {
      setCreateError(`Email address "${cleanEmail}" is already registered to ${existingEmailUser.name}.`);
      return;
    }

    try {
      setCreateLoading(true);
      const res = await createTeacherAccount(token, {
        teacherId: cleanId,
        name: cleanName,
        email: cleanEmail,
        password: cleanPassword,
        role: createData.role
      });
      showToast(res.message || `Account created for ${cleanName}`, "success");
      handleCloseCreateModal();
      fetchUsers();
    } catch (err) {
      setCreateError(err.message || "Failed to create account.");
    } finally {
      setCreateLoading(false);
    }
  };

  // Format date helper
  const formatDate = (isoString) => {
    if (!isoString) return "Never logged in";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="admin-portal-container">
      {/* Top Banner Header */}
      <div className="admin-header-bar">
        <div className="admin-title-group">
          <div className="admin-badge-indicator">
            <span className="admin-pulse" />
            ADMIN PORTAL
          </div>
          <h1 className="admin-main-title">User Directory & System Telemetry</h1>
          <p className="admin-subtitle">
            Manage teacher accounts, monitor login activity, and configure permissions.
          </p>
        </div>

        <div className="admin-header-actions">
          <Link to="/dashboard" className="btn btn-ghost admin-switch-view-btn">
            ← Switch to Dashboard
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={fetchUsers}
            disabled={loading}
            title="Refresh user list"
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
          <button
            type="button"
            className="btn btn-primary admin-add-user-btn"
            onClick={handleOpenCreateModal}
          >
            + Add New User
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="stat-card-icon" style={{ background: "rgba(13, 148, 136, 0.15)", color: "var(--primary-hover)" }}>
            👥
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">TOTAL REGISTERED USERS</span>
            <strong className="stat-card-value">{stats.total}</strong>
            <span className="stat-card-sub">{stats.teachersCount} Teachers · {stats.admins} Admins</span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--green)" }}>
            ⚡
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">ACTIVE ACCOUNTS</span>
            <strong className="stat-card-value">{stats.active}</strong>
            <span className="stat-card-sub">{stats.total - stats.active} Inactive / Suspended</span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon" style={{ background: "rgba(59, 130, 246, 0.15)", color: "var(--blue)" }}>
            🛡️
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">SYSTEM ADMINISTRATORS</span>
            <strong className="stat-card-value">{stats.admins}</strong>
            <span className="stat-card-sub">Full system management access</span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon" style={{ background: "rgba(245, 158, 11, 0.15)", color: "var(--amber)" }}>
            📊
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">GOOGLE SHEETS LINKED</span>
            <strong className="stat-card-value">{stats.googleConnected}</strong>
            <span className="stat-card-sub">Add-on paired & authorized</span>
          </div>
        </div>
      </div>

      {/* Controls Bar: Search & Filters */}
      <div className="admin-controls-card">
        <div className="admin-search-wrapper">
          <span className="admin-search-icon">🔍</span>
          <input
            type="text"
            className="admin-search-input"
            placeholder="Search by name, email, or account ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="admin-clear-search"
              onClick={() => setSearchQuery("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="admin-filters-group">
          <div className="admin-filter-item">
            <label htmlFor="admin-role-filter">ROLE</label>
            <select
              id="admin-role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">All Roles ({stats.total})</option>
              <option value="teacher">Teachers ({stats.teachersCount})</option>
              <option value="admin">Admins ({stats.admins})</option>
            </select>
          </div>

          <div className="admin-filter-item">
            <label htmlFor="admin-status-filter">STATUS</label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Status</option>
              <option value="active">Active ({stats.active})</option>
              <option value="inactive">Inactive ({stats.total - stats.active})</option>
            </select>
          </div>

          {(searchQuery || roleFilter !== "ALL" || statusFilter !== "ALL") && (
            <button
              type="button"
              className="btn btn-ghost admin-reset-filters-btn"
              onClick={() => {
                setSearchQuery("");
                setRoleFilter("ALL");
                setStatusFilter("ALL");
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Users Table */}
      <div className="admin-table-container">
        {loading && teachers.length === 0 ? (
          <div className="admin-loading-state">
            <div className="spinner" />
            <p>Loading user records and authentication telemetry...</p>
          </div>
        ) : error && teachers.length === 0 ? (
          <div className="admin-empty-state">
            <span style={{ fontSize: "2rem" }}>⚠</span>
            <p className="empty-title">Error Loading Users</p>
            <p className="empty-desc">{error}</p>
            <button type="button" className="btn btn-primary" onClick={fetchUsers}>
              Try Again
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-empty-state">
            <span style={{ fontSize: "2.5rem" }}>🔍</span>
            <p className="empty-title">No Matching Users Found</p>
            <p className="empty-desc">
              Try adjusting your search query or clear the active role and status filters.
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setSearchQuery("");
                setRoleFilter("ALL");
                setStatusFilter("ALL");
              }}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View (>= 769px) */}
            <div className="table-responsive admin-desktop-table-view">
              <table className="admin-users-table">
                <thead>
                  <tr>
                    <th>USER</th>
                    <th>EMAIL</th>
                    <th>ROLE</th>
                    <th>STATUS</th>
                    <th>ADD-ON</th>
                    <th>LAST LOGIN</th>
                    <th className="col-registered">REGISTERED</th>
                    <th style={{ textAlign: "right" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((item) => {
                    const isCurrentAdmin = item.teacherId === user?.teacherId;
                    const isTogglingRole = actionInProgress === `role-${item.teacherId}`;
                    const isTogglingStatus = actionInProgress === `status-${item.teacherId}`;

                    return (
                      <tr key={item._id || item.teacherId} className={item.status === "inactive" ? "row-inactive" : ""}>
                        {/* Name & ID */}
                        <td>
                          <div className="admin-user-cell">
                            <div className={`user-avatar-badge ${item.role === "admin" ? "avatar-admin" : ""}`}>
                              {item.name?.charAt(0)?.toUpperCase() || "U"}
                            </div>
                            <div className="user-text-info">
                              <strong className="user-display-name">
                                {item.name}
                                {isCurrentAdmin && <span className="you-pill">YOU</span>}
                              </strong>
                              <span className="user-id-code">Account ID: {item.teacherId}</span>
                            </div>
                          </div>
                        </td>

                        {/* Email */}
                        <td>
                          <div className="admin-email-cell" title={item.email}>
                            <span className="admin-email-text">{item.email}</span>
                            <button
                              type="button"
                              className="admin-copy-icon-btn"
                              title="Copy email address"
                              onClick={() => {
                                navigator.clipboard.writeText(item.email);
                                showToast(`Copied ${item.email}`, "info");
                              }}
                            >
                              📋
                            </button>
                          </div>
                        </td>

                        {/* Role */}
                        <td>
                          <span className={`admin-role-badge ${item.role === "admin" ? "badge-admin" : "badge-teacher"}`}>
                            {item.role === "admin" ? "🛡️ ADMIN" : "TEACHER"}
                          </span>
                        </td>

                        {/* Status */}
                        <td>
                          <span className={`admin-status-pill ${item.status === "active" ? "status-active" : "status-inactive"}`}>
                            <span className="status-dot" />
                            {item.status === "active" ? "Active" : "Inactive"}
                          </span>
                        </td>

                        {/* Google Sheets Addon */}
                        <td>
                          {item.googleConnected ? (
                            <div className="google-connected-tag" title={item.connectedSpreadsheetName || "Connected"}>
                              <span className="google-dot-green">✓</span>
                              <span>{item.connectedSpreadsheetName || "Connected"}</span>
                            </div>
                          ) : (
                            <span className="google-disconnected-tag">Not Connected</span>
                          )}
                        </td>

                        {/* Last Login Telemetry */}
                        <td>
                          <div className="telemetry-time-cell">
                            <span className="time-primary">{formatDate(item.lastLoginAt)}</span>
                            <span className="time-secondary inline-registered">
                              Joined {item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                            </span>
                          </div>
                        </td>

                        {/* Created At */}
                        <td className="col-registered">
                          <span className="time-secondary">
                            {item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                          </span>
                        </td>

                        {/* Actions */}
                        <td style={{ textAlign: "right" }}>
                          <div className="admin-action-buttons">
                            {/* Role Toggle Button */}
                            <button
                              type="button"
                              className={`btn-action-small ${item.role === "admin" ? "btn-demote" : "btn-promote"}`}
                              disabled={isTogglingRole || isCurrentAdmin}
                              onClick={() => handleToggleRole(item.teacherId, item.role)}
                              title={isCurrentAdmin ? "Cannot demote your own admin account" : item.role === "admin" ? "Demote to Teacher" : "Make Admin"}
                            >
                              {isTogglingRole ? "..." : item.role === "admin" ? "Demote" : "Make Admin"}
                            </button>

                            {/* Status Toggle Button */}
                            <button
                              type="button"
                              className={`btn-action-small ${item.status === "active" ? "btn-deactivate" : "btn-activate"}`}
                              disabled={isTogglingStatus || isCurrentAdmin}
                              onClick={() => handleToggleStatus(item.teacherId, item.status)}
                              title={isCurrentAdmin ? "Cannot deactivate yourself" : item.status === "active" ? "Deactivate Account" : "Activate Account"}
                            >
                              {isTogglingStatus ? "..." : item.status === "active" ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (< 769px) */}
            <div className="admin-mobile-cards-view">
              {filteredUsers.map((item) => {
                const isCurrentAdmin = item.teacherId === user?.teacherId;
                const isTogglingRole = actionInProgress === `role-${item.teacherId}`;
                const isTogglingStatus = actionInProgress === `status-${item.teacherId}`;

                return (
                  <div
                    key={`mobile-${item._id || item.teacherId}`}
                    className={`admin-mobile-card ${item.status === "inactive" ? "row-inactive" : ""}`}
                  >
                    {/* Top Row: User Avatar, Name, ID, Badges */}
                    <div className="mobile-card-header">
                      <div className="mobile-card-user-info">
                        <div className={`user-avatar-badge ${item.role === "admin" ? "avatar-admin" : ""}`}>
                          {item.name?.charAt(0)?.toUpperCase() || "U"}
                        </div>
                        <div className="user-text-info">
                          <strong className="user-display-name">
                            {item.name}
                            {isCurrentAdmin && <span className="you-pill">YOU</span>}
                          </strong>
                          <span className="user-id-code">Account ID: {item.teacherId}</span>
                        </div>
                      </div>
                      <div className="mobile-card-badges">
                        <span className={`admin-role-badge ${item.role === "admin" ? "badge-admin" : "badge-teacher"}`}>
                          {item.role === "admin" ? "🛡️ ADMIN" : "TEACHER"}
                        </span>
                        <span className={`admin-status-pill ${item.status === "active" ? "status-active" : "status-inactive"}`}>
                          <span className="status-dot" />
                          {item.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    {/* Metadata Rows */}
                    <div className="mobile-card-body">
                      {/* Email with copy */}
                      <div className="mobile-card-row">
                        <span className="mobile-row-label">EMAIL</span>
                        <div className="admin-email-cell">
                          <span className="mobile-email-text">{item.email}</span>
                          <button
                            type="button"
                            className="admin-copy-icon-btn"
                            title="Copy email address"
                            onClick={() => {
                              navigator.clipboard.writeText(item.email);
                              showToast(`Copied ${item.email}`, "info");
                            }}
                          >
                            📋
                          </button>
                        </div>
                      </div>

                      {/* Google Sheets Link */}
                      <div className="mobile-card-row">
                        <span className="mobile-row-label">GOOGLE SHEETS</span>
                        {item.googleConnected ? (
                          <div className="google-connected-tag" title={item.connectedSpreadsheetName || "Connected"}>
                            <span className="google-dot-green">✓</span>
                            <span>{item.connectedSpreadsheetName || "Connected"}</span>
                          </div>
                        ) : (
                          <span className="google-disconnected-tag">Not Connected</span>
                        )}
                      </div>

                      {/* Last Login */}
                      <div className="mobile-card-row">
                        <span className="mobile-row-label">LAST LOGIN</span>
                        <span className="time-primary">{formatDate(item.lastLoginAt)}</span>
                      </div>

                      {/* Registered Date */}
                      <div className="mobile-card-row">
                        <span className="mobile-row-label">REGISTERED</span>
                        <span className="time-secondary">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mobile-card-actions">
                      <button
                        type="button"
                        className={`mobile-action-btn ${item.role === "admin" ? "btn-demote" : "btn-promote"}`}
                        disabled={isTogglingRole || isCurrentAdmin}
                        onClick={() => handleToggleRole(item.teacherId, item.role)}
                        title={isCurrentAdmin ? "Cannot demote your own admin account" : item.role === "admin" ? "Demote to Teacher" : "Make Admin"}
                      >
                        {isTogglingRole ? "..." : item.role === "admin" ? "Demote" : "Make Admin"}
                      </button>

                      <button
                        type="button"
                        className={`mobile-action-btn ${item.status === "active" ? "btn-deactivate" : "btn-activate"}`}
                        disabled={isTogglingStatus || isCurrentAdmin}
                        onClick={() => handleToggleStatus(item.teacherId, item.status)}
                        title={isCurrentAdmin ? "Cannot deactivate yourself" : item.status === "active" ? "Deactivate Account" : "Activate Account"}
                      >
                        {isTogglingStatus ? "..." : item.status === "active" ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* CREATE USER MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={handleCloseCreateModal}
        title="Add New User Account"
        maxWidth="580px"
      >
        <form onSubmit={handleCreateSubmit} className="admin-create-form" noValidate>
          <div className="form-row-grid">
            <div className="form-group">
              <div className="label-with-action">
                <label htmlFor="modal-teacher-id">ACCOUNT ID (AUTO-GENERATED) *</label>
                <button
                  type="button"
                  className="btn-link-action"
                  onClick={() => {
                    const newId = `ACC-${Math.floor(100000 + Math.random() * 900000)}`;
                    setCreateData((prev) => ({ ...prev, teacherId: newId }));
                    showToast(`Generated ${newId}`, "info");
                  }}
                  title="Generate a new unique Account ID"
                >
                  ↻ Regenerate
                </button>
              </div>
              <input
                id="modal-teacher-id"
                type="text"
                required
                placeholder="e.g., ACC-104928"
                value={createData.teacherId}
                onChange={(e) => setCreateData({ ...createData, teacherId: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="modal-name">FULL NAME *</label>
              <input
                id="modal-name"
                type="text"
                required
                placeholder="e.g., Dr. Jane Doe"
                value={createData.name}
                onChange={(e) => setCreateData({ ...createData, name: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="modal-email">EMAIL ADDRESS *</label>
            <input
              id="modal-email"
              type="email"
              required
              placeholder="user@university.edu"
              value={createData.email}
              onChange={(e) => setCreateData({ ...createData, email: e.target.value })}
            />
          </div>

          <div className="admin-modal-info-box">
            <span className="info-box-icon">📧</span>
            <div className="info-box-text">
              <strong>Automated Credential Email & First-Login Security</strong>
              <p>
                An email containing these login credentials will be automatically sent to the user.
                For security, they will be required to change this temporary password immediately upon their first sign in.
              </p>
            </div>
          </div>

          <div className="form-row-grid">
            <div className="form-group">
              <div className="label-with-action">
                <label htmlFor="modal-password">INITIAL PASSWORD *</label>
                <button
                  type="button"
                  className="btn-link-action"
                  onClick={handleGenerateRandomPassword}
                  title="Generate a cryptographically secure 12-character password"
                >
                  ⚡ Generate Random
                </button>
              </div>
              <div className={`password-input-wrapper ${createData.password ? "has-copy" : ""}`}>
                <input
                  id="modal-password"
                  type={showModalPassword ? "text" : "password"}
                  required
                  placeholder="Min. 8 characters"
                  value={createData.password}
                  onChange={(e) => setCreateData({ ...createData, password: e.target.value })}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowModalPassword(!showModalPassword)}
                  title={showModalPassword ? "Hide password" : "Show password"}
                  aria-label={showModalPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showModalPassword ? "👁️" : "👁️‍🗨️"}
                </button>
                {createData.password && (
                  <button
                    type="button"
                    className="password-copy-btn"
                    onClick={() => {
                      navigator.clipboard.writeText(createData.password);
                      showToast("Password copied to clipboard!", "info");
                    }}
                    title="Copy generated password"
                    tabIndex={-1}
                  >
                    📋
                  </button>
                )}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="modal-role">ASSIGN ROLE *</label>
              <select
                id="modal-role"
                value={createData.role}
                onChange={(e) => setCreateData({ ...createData, role: e.target.value })}
              >
                <option value="teacher">Teacher (Standard)</option>
                <option value="admin">Administrator (Full Access)</option>
              </select>
            </div>
          </div>

          {createError && (
            <div className="alert error auth-alert" role="alert" style={{ marginTop: "12px" }}>
              <span>⚠ {createError}</span>
            </div>
          )}

          <div className="modal-actions" style={{ marginTop: "24px" }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleCloseCreateModal}
              disabled={createLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={createLoading}
            >
              {createLoading ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

