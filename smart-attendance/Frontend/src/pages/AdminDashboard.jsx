import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  getAllTeachers,
  createTeacherAccount,
  updateTeacherRole,
  updateTeacherStatus
} from "../api/backendApi";
import { useToast } from "../context/useToast";
import Modal from "../components/Modal";
import PasswordInput from "../components/PasswordInput";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  CopyIcon,
  MailIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SparklesIcon,
  SpreadsheetIcon,
  UsersIcon,
  XIcon
} from "../components/Icons";

export default function AdminDashboard({ user }) {
  const { showToast } = useToast();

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
    const currentToken = sessionStorage.getItem("token");
    if (!currentToken) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await getAllTeachers(currentToken);
      setTeachers(res.teachers || []);
    } catch (err) {
      setError(err.message || "Failed to load user directory.");
      showToast(err.message || "Failed to load users.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      const currentToken = sessionStorage.getItem("token");
      if (!currentToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await getAllTeachers(currentToken);
        if (active) {
          setTeachers(res.teachers || []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load user directory.");
          showToast(err.message || "Failed to load users.", "error");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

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
      const currentToken = sessionStorage.getItem("token");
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
      const currentToken = sessionStorage.getItem("token");
      setActionInProgress(`status-${teacherId}`);
      await updateTeacherStatus(currentToken, teacherId, nextStatus);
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

    const getRandom = (pool) => {
      if (window.crypto?.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return pool.charAt(arr[0] % pool.length);
      }
      return pool.charAt(Math.floor(Math.random() * pool.length));
    };

    const chars = [
      getRandom(uppercase),
      getRandom(lowercase),
      getRandom(numbers),
      getRandom(symbols)
    ];

    const all = uppercase + lowercase + numbers + symbols;
    for (let i = 4; i < 12; i++) {
      chars.push(getRandom(all));
    }

    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    const generated = chars.join("");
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
      const currentToken = sessionStorage.getItem("token");
      setCreateLoading(true);
      const res = await createTeacherAccount(currentToken, {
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

  const copyEmail = (email) => {
    navigator.clipboard.writeText(email);
    showToast(`Copied ${email}`, "info");
  };

  return (
    <div className="admin-portal-container">
      {/* Top Header */}
      <div className="admin-header-bar">
        <div className="admin-title-group">
          <div className="admin-badge-indicator">
            <span className="admin-pulse" />
            <span>ADMIN PORTAL</span>
          </div>
          <h1 className="admin-main-title">User Directory & System Telemetry</h1>
          <p className="admin-subtitle">
            Manage faculty accounts, monitor sign-in telemetry, and configure access roles.
          </p>
        </div>

        <div className="admin-header-actions">
          <Link to="/dashboard" className="btn btn-secondary admin-switch-view-btn">
            <ArrowLeftIcon size={15} />
            <span>Dashboard</span>
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={fetchUsers}
            disabled={loading}
            title="Refresh user list"
          >
            <RefreshIcon size={15} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary admin-add-user-btn"
            onClick={handleOpenCreateModal}
          >
            <PlusIcon size={15} />
            <span>Add New User</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="stat-card-icon kpi-teal">
            <UsersIcon size={20} />
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">Total Registered Users</span>
            <strong className="stat-card-value">{stats.total}</strong>
            <span className="stat-card-sub">
              {stats.teachersCount} Teachers · {stats.admins} Admins
            </span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon kpi-green">
            <CheckCircleIcon size={20} />
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">Active Accounts</span>
            <strong className="stat-card-value">{stats.active}</strong>
            <span className="stat-card-sub">
              {stats.total - stats.active} Inactive / Suspended
            </span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon kpi-blue">
            <ShieldIcon size={20} />
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">System Administrators</span>
            <strong className="stat-card-value">{stats.admins}</strong>
            <span className="stat-card-sub">Full system management access</span>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="stat-card-icon kpi-amber">
            <SpreadsheetIcon size={20} />
          </div>
          <div className="stat-card-info">
            <span className="stat-card-label">Google Sheets Linked</span>
            <strong className="stat-card-value">{stats.googleConnected}</strong>
            <span className="stat-card-sub">Add-on paired & authorized</span>
          </div>
        </div>
      </div>

      {/* Controls Bar: Search & Filters */}
      <div className="admin-controls-card">
        <div className="admin-search-wrapper">
          <span className="admin-search-icon">
            <SearchIcon size={16} />
          </span>
          <input
            type="text"
            className="admin-search-input"
            placeholder="Search by name, email, or account ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search users"
          />
          {searchQuery && (
            <button
              type="button"
              className="admin-clear-search"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <XIcon size={14} />
            </button>
          )}
        </div>

        <div className="admin-filters-group">
          <div className="admin-filter-item">
            <label htmlFor="admin-role-filter">Role</label>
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
            <label htmlFor="admin-status-filter">Status</label>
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
              className="btn btn-secondary admin-reset-filters-btn"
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
            <div className="empty-state-icon warning">
              <AlertTriangleIcon size={24} />
            </div>
            <p className="empty-title">Error Loading Users</p>
            <p className="empty-desc">{error}</p>
            <button type="button" className="btn btn-primary" onClick={fetchUsers}>
              Try Again
            </button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-empty-state">
            <div className="empty-state-icon">
              <SearchIcon size={24} />
            </div>
            <p className="empty-title">No Matching Users Found</p>
            <p className="empty-desc">
              Try adjusting your search query or clear the active role and status filters.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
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
                      <tr
                        key={item._id || item.teacherId}
                        className={item.status === "inactive" ? "row-inactive" : ""}
                      >
                        <td>
                          <div className="admin-user-cell">
                            <div
                              className={`user-avatar-badge ${
                                item.role === "admin" ? "avatar-admin" : ""
                              }`}
                            >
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

                        <td>
                          <div className="admin-email-cell" title={item.email}>
                            <span className="admin-email-text">{item.email}</span>
                            <button
                              type="button"
                              className="admin-copy-icon-btn"
                              title="Copy email address"
                              aria-label={`Copy ${item.email}`}
                              onClick={() => copyEmail(item.email)}
                            >
                              <CopyIcon size={14} />
                            </button>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`admin-role-badge ${
                              item.role === "admin" ? "badge-admin" : "badge-teacher"
                            }`}
                          >
                            {item.role === "admin" && <ShieldIcon size={11} />}
                            <span>{item.role === "admin" ? "ADMIN" : "TEACHER"}</span>
                          </span>
                        </td>

                        <td>
                          <span
                            className={`admin-status-pill ${
                              item.status === "active" ? "status-active" : "status-inactive"
                            }`}
                          >
                            <span className="status-dot" />
                            {item.status === "active" ? "Active" : "Inactive"}
                          </span>
                        </td>

                        <td>
                          {item.googleConnected ? (
                            <div
                              className="google-connected-tag"
                              title={item.connectedSpreadsheetName || "Connected"}
                            >
                              <span className="google-dot-green">✓</span>
                              <span>{item.connectedSpreadsheetName || "Connected"}</span>
                            </div>
                          ) : (
                            <span className="google-disconnected-tag">Not Connected</span>
                          )}
                        </td>

                        <td>
                          <div className="telemetry-time-cell">
                            <span className="time-primary">{formatDate(item.lastLoginAt)}</span>
                            <span className="time-secondary inline-registered">
                              Joined{" "}
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric"
                                  })
                                : "—"}
                            </span>
                          </div>
                        </td>

                        <td className="col-registered">
                          <span className="time-secondary">
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric"
                                })
                              : "—"}
                          </span>
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <div className="admin-action-buttons">
                            <button
                              type="button"
                              className={`btn-action-small ${
                                item.role === "admin" ? "btn-demote" : "btn-promote"
                              }`}
                              disabled={isTogglingRole || isCurrentAdmin}
                              onClick={() => handleToggleRole(item.teacherId, item.role)}
                              title={
                                isCurrentAdmin
                                  ? "Cannot demote your own admin account"
                                  : item.role === "admin"
                                  ? "Demote to Teacher"
                                  : "Make Admin"
                              }
                            >
                              {isTogglingRole ? "..." : item.role === "admin" ? "Demote" : "Make Admin"}
                            </button>

                            <button
                              type="button"
                              className={`btn-action-small ${
                                item.status === "active" ? "btn-deactivate" : "btn-activate"
                              }`}
                              disabled={isTogglingStatus || isCurrentAdmin}
                              onClick={() => handleToggleStatus(item.teacherId, item.status)}
                              title={
                                isCurrentAdmin
                                  ? "Cannot deactivate yourself"
                                  : item.status === "active"
                                  ? "Deactivate Account"
                                  : "Activate Account"
                              }
                            >
                              {isTogglingStatus
                                ? "..."
                                : item.status === "active"
                                ? "Deactivate"
                                : "Activate"}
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
                    className={`admin-mobile-card ${
                      item.status === "inactive" ? "row-inactive" : ""
                    }`}
                  >
                    <div className="mobile-card-header">
                      <div className="mobile-card-user-info">
                        <div
                          className={`user-avatar-badge ${
                            item.role === "admin" ? "avatar-admin" : ""
                          }`}
                        >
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
                        <span
                          className={`admin-role-badge ${
                            item.role === "admin" ? "badge-admin" : "badge-teacher"
                          }`}
                        >
                          {item.role === "admin" && <ShieldIcon size={11} />}
                          <span>{item.role === "admin" ? "ADMIN" : "TEACHER"}</span>
                        </span>
                        <span
                          className={`admin-status-pill ${
                            item.status === "active" ? "status-active" : "status-inactive"
                          }`}
                        >
                          <span className="status-dot" />
                          {item.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </div>

                    <div className="mobile-card-body">
                      <div className="mobile-card-row">
                        <span className="mobile-row-label">EMAIL</span>
                        <div className="admin-email-cell">
                          <span className="mobile-email-text">{item.email}</span>
                          <button
                            type="button"
                            className="admin-copy-icon-btn"
                            title="Copy email address"
                            aria-label={`Copy ${item.email}`}
                            onClick={() => copyEmail(item.email)}
                          >
                            <CopyIcon size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="mobile-card-row">
                        <span className="mobile-row-label">GOOGLE SHEETS</span>
                        {item.googleConnected ? (
                          <div
                            className="google-connected-tag"
                            title={item.connectedSpreadsheetName || "Connected"}
                          >
                            <span className="google-dot-green">✓</span>
                            <span>{item.connectedSpreadsheetName || "Connected"}</span>
                          </div>
                        ) : (
                          <span className="google-disconnected-tag">Not Connected</span>
                        )}
                      </div>

                      <div className="mobile-card-row">
                        <span className="mobile-row-label">LAST LOGIN</span>
                        <span className="time-primary">{formatDate(item.lastLoginAt)}</span>
                      </div>

                      <div className="mobile-card-row">
                        <span className="mobile-row-label">REGISTERED</span>
                        <span className="time-secondary">
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric"
                              })
                            : "—"}
                        </span>
                      </div>
                    </div>

                    <div className="mobile-card-actions">
                      <button
                        type="button"
                        className={`mobile-action-btn ${
                          item.role === "admin" ? "btn-demote" : "btn-promote"
                        }`}
                        disabled={isTogglingRole || isCurrentAdmin}
                        onClick={() => handleToggleRole(item.teacherId, item.role)}
                      >
                        {isTogglingRole ? "..." : item.role === "admin" ? "Demote" : "Make Admin"}
                      </button>

                      <button
                        type="button"
                        className={`mobile-action-btn ${
                          item.status === "active" ? "btn-deactivate" : "btn-activate"
                        }`}
                        disabled={isTogglingStatus || isCurrentAdmin}
                        onClick={() => handleToggleStatus(item.teacherId, item.status)}
                      >
                        {isTogglingStatus
                          ? "..."
                          : item.status === "active"
                          ? "Deactivate"
                          : "Activate"}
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
                <label htmlFor="modal-teacher-id">Account ID (Auto-Generated) *</label>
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
                  <RefreshIcon size={12} />
                  <span>Regenerate</span>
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
              <label htmlFor="modal-name">Full Name *</label>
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
            <label htmlFor="modal-email">Email Address *</label>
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
            <span className="info-box-icon">
              <MailIcon size={18} />
            </span>
            <div className="info-box-text">
              <strong>Automated Credential Email & First-Login Security</strong>
              <p>
                An email containing these login credentials will be sent to the user.
                They will be required to change this temporary password upon their first sign-in.
              </p>
            </div>
          </div>

          <div className="form-row-grid">
            <div className="form-group">
              <div className="label-with-action">
                <label htmlFor="modal-password">Initial Password *</label>
                <button
                  type="button"
                  className="btn-link-action"
                  onClick={handleGenerateRandomPassword}
                  title="Generate a cryptographically secure 12-character password"
                >
                  <SparklesIcon size={12} />
                  <span>Generate Random</span>
                </button>
              </div>
              <PasswordInput
                id="modal-password"
                value={createData.password}
                onChange={(e) => setCreateData({ ...createData, password: e.target.value })}
                placeholder="Min. 8 characters"
                showPassword={showModalPassword}
                onToggleShow={() => setShowModalPassword((prev) => !prev)}
                onCopy={() => {
                  navigator.clipboard.writeText(createData.password);
                  showToast("Password copied to clipboard", "info");
                }}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="modal-role">Assign Role *</label>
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
            <div className="alert error auth-alert" role="alert">
              <AlertTriangleIcon size={16} />
              <span>{createError}</span>
            </div>
          )}

          <div className="modal-actions" style={{ marginTop: "20px" }}>
            <button
              type="button"
              className="btn btn-secondary"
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
