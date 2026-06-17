document.addEventListener("DOMContentLoaded", async () => {
  // Check auth and verify admin role
  const currentUser = await api.checkAuth();
  if (!currentUser) return;
  
  if (currentUser.role !== "admin") {
    alert("Unauthorized: Admin access only.");
    window.location.href = "/index.html";
    return;
  }

  // Render Left Sidebar profile info
  const sidebarAvatar = document.getElementById("sidebar-avatar");
  const sidebarUsername = document.getElementById("sidebar-username");
  const sidebarHandle = document.getElementById("sidebar-handle");
  const logoutBtn = document.getElementById("logout-btn");

  if (sidebarUsername) sidebarUsername.textContent = currentUser.display_name || currentUser.username;
  if (sidebarHandle) sidebarHandle.textContent = `@${currentUser.username}`;
  renderAvatar(sidebarAvatar, currentUser);

  // Show Admin link on admin sidebar
  const navAdmin = document.getElementById("nav-admin");
  if (navAdmin) navAdmin.classList.remove("hidden");

  // Bind logout btn
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      api.clear();
      showToast("Logged out successfully", "success");
      setTimeout(() => { window.location.href = "/login.html"; }, 800);
    });
  }

  // Cache elements
  const statsUsers = document.getElementById("admin-stats-users");
  const statsPosts = document.getElementById("admin-stats-posts");
  const statsComments = document.getElementById("admin-stats-comments");
  const statsReports = document.getElementById("admin-stats-reports");
  const reportsTableBody = document.getElementById("reports-table-body");
  const usersTableBody = document.getElementById("users-table-body");
  const themeToggle = document.getElementById("theme-toggle");

  // Toast Helper
  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let icon = "ℹ️";
    if (type === "success") icon = "✅";
    if (type === "error") icon = "❌";

    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("toast-out");
      toast.addEventListener("transitionend", () => {
        toast.remove();
      });
    }, 3000);
  }

  // Theme controller
  function initThemeToggle() {
    function updateThemeButton(theme) {
      if (themeToggle) themeToggle.textContent = theme === "light" ? "🌙" : "☀️";
    }
    
    const currentTheme = localStorage.getItem("theme") || "dark";
    updateThemeButton(currentTheme);

    if (themeToggle) {
      themeToggle.addEventListener("click", () => {
        const activeTheme = localStorage.getItem("theme") || "dark";
        if (activeTheme === "dark") {
          document.documentElement.setAttribute("data-theme", "light");
          localStorage.setItem("theme", "light");
          updateThemeButton("light");
          showToast("Switched to Light mode", "success");
        } else {
          document.documentElement.removeAttribute("data-theme");
          localStorage.setItem("theme", "dark");
          updateThemeButton("dark");
          showToast("Switched to Dark mode", "success");
        }
      });
    }
  }

  // Load stats counters
  async function loadStats() {
    try {
      const stats = await api.getAdminStats();
      statsUsers.textContent = stats.totalUsers;
      statsPosts.textContent = stats.totalPosts;
      statsComments.textContent = stats.totalComments;
      statsReports.textContent = stats.totalReports;
    } catch (err) {
      showToast("Failed to fetch admin stats", "error");
    }
  }

  // Load reports log
  async function loadReports() {
    try {
      const reports = await api.getAdminReports();
      reportsTableBody.innerHTML = "";

      if (reports.length === 0) {
        reportsTableBody.innerHTML = `
          <tr>
            <td colspan="6" style="padding: 2rem; text-align: center; color: var(--color-text-muted);">
              No reports filed yet. Good job!
            </td>
          </tr>
        `;
        return;
      }

      reports.forEach(report => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid var(--color-border)";
        
        const type = report.reported_post_id ? "Post" : "User Profile";
        
        let targetDetail = "";
        let deleteBtn = "";

        if (report.reported_post_id) {
          const author = report.post_author_username || "Unknown";
          const snippet = report.post_content ? (report.post_content.length > 40 ? report.post_content.substring(0, 40) + "..." : report.post_content) : "[No content]";
          targetDetail = `
            <div><strong>Author:</strong> @${author}</div>
            <div style="font-size:0.8rem; color:var(--color-text-muted); font-style:italic;">"${snippet}"</div>
          `;
          deleteBtn = `
            <button class="danger-btn delete-content-btn" data-post-id="${report.reported_post_id}" style="font-size:0.75rem; padding:0.35rem 0.75rem; gap: 0.35rem;">
              <svg class="icon" viewBox="0 0 24 24" style="width:12px; height:12px; stroke:#fff;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              <span>Delete Post</span>
            </button>`;
        } else {
          targetDetail = `<strong>User:</strong> @${report.reported_username || "Unknown"}`;
          deleteBtn = `
            <button class="danger-btn deactivate-user-btn" data-user-id="${report.reported_user_id}" style="font-size:0.75rem; padding:0.35rem 0.75rem; gap: 0.35rem;">
              <svg class="icon" viewBox="0 0 24 24" style="width:12px; height:12px; stroke:#fff;"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
              <span>Deactivate</span>
            </button>`;
        }

        const formattedDate = new Date(report.created_at).toLocaleDateString(undefined, {
          month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
        });

        const statusPill = report.status === "resolved" 
          ? `<span style="color:var(--color-success); font-weight:600; display:inline-flex; align-items:center; gap:0.25rem;"><svg class="icon" viewBox="0 0 24 24" style="width:14px; height:14px; stroke:var(--color-success);"><polyline points="20 6 9 17 4 12"></polyline></svg> Resolved</span>`
          : `<span style="color:var(--color-danger); font-weight:600; display:inline-flex; align-items:center; gap:0.25rem;"><svg class="icon" viewBox="0 0 24 24" style="width:14px; height:14px; stroke:var(--color-danger);"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> Pending</span>`;

        let actionButtons = "";
        if (report.status === "pending") {
          actionButtons = `
            <div style="display:flex; gap:0.5rem; justify-content:flex-end; align-items:center;">
              ${deleteBtn}
              <button class="primary-btn resolve-report-btn" data-report-id="${report.id}" style="font-size:0.75rem; padding:0.35rem 0.75rem; gap: 0.35rem;">
                <svg class="icon" viewBox="0 0 24 24" style="width:12px; height:12px; stroke:#fff;"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>Resolve</span>
              </button>
            </div>
          `;
        } else {
          actionButtons = `<div style="text-align:right; color:var(--color-text-muted); font-style:italic;">Resolved</div>`;
        }

        tr.innerHTML = `
          <td style="padding: 1rem;">@${report.reporter_username}</td>
          <td style="padding: 1rem;"><span style="background:var(--bg-surface-hover); padding:0.25rem 0.5rem; border-radius:4px; font-size:0.75rem;">${type}</span></td>
          <td style="padding: 1rem;">${targetDetail}</td>
          <td style="padding: 1rem; max-width: 200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHTML(report.reason)}">${escapeHTML(report.reason)}</td>
          <td style="padding: 1rem; white-space:nowrap;">${formattedDate}</td>
          <td style="padding: 1rem;">${actionButtons}</td>
        `;

        // Bind delete content button
        const delBtnEl = tr.querySelector(".delete-content-btn");
        if (delBtnEl) {
          delBtnEl.addEventListener("click", async () => {
            if (confirm("Are you sure you want to delete this reported post?")) {
              try {
                const postId = delBtnEl.dataset.postId;
                await api.adminDeletePost(postId);
                showToast("Post deleted successfully", "success");
                
                // Automatically resolve report too
                const repId = tr.querySelector(".resolve-report-btn").dataset.reportId;
                await api.resolveReport(repId);
                
                loadReports();
                loadStats();
              } catch (e) {
                showToast(e.message || "Failed to delete post", "error");
              }
            }
          });
        }

        // Bind deactivate user button
        const deactBtnEl = tr.querySelector(".deactivate-user-btn");
        if (deactBtnEl) {
          deactBtnEl.addEventListener("click", async () => {
            const userId = deactBtnEl.dataset.userId;
            if (confirm("Are you sure you want to deactivate/de-authorize this user's account?")) {
              try {
                const result = await api.toggleUserActive(userId);
                showToast(result.message, "success");
                
                // Automatically resolve report too
                const repId = tr.querySelector(".resolve-report-btn").dataset.reportId;
                await api.resolveReport(repId);
                
                loadReports();
                loadUsers();
                loadStats();
              } catch (e) {
                showToast(e.message || "Failed to deactivate user", "error");
              }
            }
          });
        }

        // Bind resolve button
        const resBtnEl = tr.querySelector(".resolve-report-btn");
        if (resBtnEl) {
          resBtnEl.addEventListener("click", async () => {
            try {
              const reportId = resBtnEl.dataset.reportId;
              await api.resolveReport(reportId);
              showToast("Report marked as resolved", "success");
              loadReports();
              loadStats();
            } catch (e) {
              showToast(e.message || "Failed to resolve report", "error");
            }
          });
        }

        reportsTableBody.appendChild(tr);
      });
    } catch (err) {
      reportsTableBody.innerHTML = `<tr><td colspan="6" style="padding:2rem; text-align:center; color:var(--color-danger);">Failed to load reports log list.</td></tr>`;
    }
  }

  // Load users moderation table
  async function loadUsers() {
    try {
      const users = await api.getAdminUsers();
      usersTableBody.innerHTML = "";

      users.forEach(user => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid var(--color-border)";
        
        const avatarText = user.avatar && user.avatar.startsWith("http")
          ? `<img src="${user.avatar}" alt="${user.username}">`
          : user.username.charAt(0).toUpperCase();

        const statusLabel = user.is_active === 1 
          ? `<span style="color:var(--color-success); font-weight:600; display:inline-flex; align-items:center; gap:0.25rem;"><svg class="icon" viewBox="0 0 24 24" style="width:14px; height:14px; stroke:var(--color-success);"><polyline points="20 6 9 17 4 12"></polyline></svg> Active</span>` 
          : `<span style="color:var(--color-danger); font-weight:600; display:inline-flex; align-items:center; gap:0.25rem;"><svg class="icon" viewBox="0 0 24 24" style="width:14px; height:14px; stroke:var(--color-danger);"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg> Suspended</span>`;

        let actionButton = "";
        if (user.role === "admin") {
          actionButton = `<span style="color:var(--color-text-muted); font-size:0.8rem; font-style:italic;">Protected</span>`;
        } else {
          if (user.is_active === 1) {
            actionButton = `
              <button class="danger-btn toggle-user-btn" data-user-id="${user.id}" data-active="${user.is_active}" style="font-size:0.75rem; padding:0.35rem 0.75rem; gap: 0.35rem;">
                <svg class="icon" viewBox="0 0 24 24" style="width:12px; height:12px; stroke:#fff;"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
                <span>Deactivate</span>
              </button>`;
          } else {
            actionButton = `
              <button class="primary-btn toggle-user-btn" data-user-id="${user.id}" data-active="${user.is_active}" style="font-size:0.75rem; padding:0.35rem 0.75rem; gap: 0.35rem;">
                <svg class="icon" viewBox="0 0 24 24" style="width:12px; height:12px; stroke:#fff;"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>Activate</span>
              </button>`;
          }
        }

        tr.innerHTML = `
          <td style="padding: 1rem; display: flex; align-items: center; gap: 0.75rem;">
            <div class="avatar-circle sm">${avatarText}</div>
            <div style="display:flex; flex-direction:column;">
              <span style="font-weight:600;">${escapeHTML(user.display_name || user.username)}</span>
              <span style="font-size:0.75rem; color:var(--color-text-muted);">@${user.username}</span>
            </div>
          </td>
          <td style="padding: 1rem;">${escapeHTML(user.email)}</td>
          <td style="padding: 1rem;"><span style="text-transform:uppercase; font-size:0.75rem; font-weight:700; background:rgba(99,102,241,0.1); color:var(--color-primary); padding:0.25rem 0.5rem; border-radius:4px;">${user.role}</span></td>
          <td style="padding: 1rem;">${statusLabel}</td>
          <td style="padding: 1rem; text-align: right;">${actionButton}</td>
        `;

        const btnEl = tr.querySelector(".toggle-user-btn");
        if (btnEl) {
          btnEl.addEventListener("click", async () => {
            const userId = btnEl.dataset.userId;
            const currentActive = parseInt(btnEl.dataset.active);
            const actionText = currentActive === 1 ? "deactivate" : "activate";
            
            if (confirm(`Are you sure you want to ${actionText} user account @${user.username}?`)) {
              try {
                const result = await api.toggleUserActive(userId);
                showToast(result.message, "success");
                loadUsers();
                loadStats();
              } catch (e) {
                showToast(e.message || "Failed to toggle user status", "error");
              }
            }
          });
        }

        usersTableBody.appendChild(tr);
      });
    } catch (err) {
      usersTableBody.innerHTML = `<tr><td colspan="5" style="padding:2rem; text-align:center; color:var(--color-danger);">Failed to load registered users list.</td></tr>`;
    }
  }

  // HTML escaping helper
  function escapeHTML(str) {
    if (!str) return "";
    return str.replace(/[&<>'"]/g, 
      tag => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
      }[tag] || tag)
    );
  }

  // Render Avatar Helper
  function renderAvatar(avatarEl, user) {
    if (!avatarEl) return;
    if (user.avatar && user.avatar.startsWith("http")) {
      avatarEl.innerHTML = `<img src="${user.avatar}" alt="${user.username}">`;
    } else {
      avatarEl.textContent = user.username.charAt(0).toUpperCase();
      avatarEl.innerHTML = user.username.charAt(0).toUpperCase();
    }
  }

  // Sync Badges Helper
  async function syncBadges() {
    try {
      const items = await api.getNotifications();
      const unread = items.filter(n => !n.is_read);
      const badge = document.getElementById("notifications-badge");
      const mobileBadge = document.getElementById("mobile-notifications-badge");
      
      if (unread.length > 0) {
        if (badge) { badge.textContent = unread.length; badge.classList.remove("hidden"); }
        if (mobileBadge) { mobileBadge.textContent = unread.length; mobileBadge.classList.remove("hidden"); }
      } else {
        if (badge) badge.classList.add("hidden");
        if (mobileBadge) mobileBadge.classList.add("hidden");
      }
    } catch (e) {
      console.error("Sync badges failed:", e);
    }
  }

  async function syncGlobalChatBadge() {
    try {
      const { unreadCount } = await api.getChatUnreadCount();
      const chatBadge = document.getElementById("chat-badge");
      const mobileChatBadge = document.getElementById("mobile-chat-badge");

      if (unreadCount > 0) {
        if (chatBadge) { chatBadge.textContent = unreadCount; chatBadge.classList.remove("hidden"); }
        if (mobileChatBadge) { mobileChatBadge.textContent = unreadCount; mobileChatBadge.classList.remove("hidden"); }
      } else {
        if (chatBadge) chatBadge.classList.add("hidden");
        if (mobileChatBadge) mobileChatBadge.classList.add("hidden");
      }
    } catch (e) {
      console.error("Sync chat badge failed:", e);
    }
  }

  // Initialize
  initThemeToggle();
  loadStats();
  loadReports();
  loadUsers();
  
  // Badge syncs
  syncBadges();
  syncGlobalChatBadge();
  setInterval(syncBadges, 15000);
  setInterval(syncGlobalChatBadge, 15000);
});
