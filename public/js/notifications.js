document.addEventListener("DOMContentLoaded", async () => {
  let currentUser = null;

  // 1. Authenticate user
  try {
    currentUser = await api.checkAuth();
    if (!currentUser) return; // Redirects inside checkAuth
  } catch (err) {
    console.error("Auth check failed:", err);
    api.redirectToLogin();
    return;
  }

  // 2. Render sidebar profile
  const sidebarAvatar = document.getElementById("sidebar-avatar");
  const sidebarUsername = document.getElementById("sidebar-username");
  const sidebarHandle = document.getElementById("sidebar-handle");

  if (sidebarUsername) sidebarUsername.textContent = currentUser.display_name || currentUser.username;
  if (sidebarHandle) sidebarHandle.textContent = `@${currentUser.username}`;
  renderAvatar(sidebarAvatar, currentUser);

  // Show Admin link if role is admin
  if (currentUser.role === "admin") {
    const navAdmin = document.getElementById("nav-admin");
    if (navAdmin) navAdmin.classList.remove("hidden");
  }

  // 3. Theme Toggle Setup
  initThemeToggle();

  // 4. Log Out Setup
  const logoutBtn = document.getElementById("logout-btn");
  const mobileLogoutBtn = document.getElementById("mobile-logout-btn-top");
  const handleLogout = () => {
    api.clear();
    showToast("Logged out successfully", "success");
    setTimeout(() => { window.location.href = "/login.html"; }, 800);
  };
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener("click", handleLogout);

  // 5. Load Sidebar Right Widgets
  loadSuggestions();
  loadTrendingPosts();

  // 6. Notifications Logic
  const notificationsContainer = document.getElementById("notifications-container");
  const markAllBtn = document.getElementById("mark-all-read-btn");

  async function loadNotificationsList() {
    try {
      const items = await api.getNotifications();
      const unread = items.filter(n => !n.is_read);

      // Sync badges on this page
      updateBadgeCounts(unread.length);

      if (items.length === 0) {
        notificationsContainer.innerHTML = `
          <div class="card notification-empty-state" style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:3rem 1.5rem; text-align:center; color:var(--color-text-muted);">
            <div style="margin-bottom:1.25rem; opacity:0.8;">
              <svg class="icon" viewBox="0 0 24 24" style="width: 48px; height: 48px; stroke-width: 1.5;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
            </div>
            <h3>No Notifications Yet</h3>
            <p style="font-size:0.85rem; max-width:280px; margin-top:0.35rem;">We'll notify you when someone interacts with your posts, comments, or follows you.</p>
          </div>
        `;
        return;
      }

      notificationsContainer.innerHTML = items.map(n => {
        const isUnread = !n.is_read;
        const activeClass = isUnread ? "unread" : "";
        const formattedDate = new Date(n.created_at).toLocaleDateString(undefined, {
          month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
        });
        const actorAvatar = n.actor_avatar && n.actor_avatar.startsWith("http")
          ? `<img src="${n.actor_avatar}" alt="${n.actor_username}">`
          : (n.actor_avatar && n.actor_avatar.startsWith("/")
              ? `<img src="${n.actor_avatar}" alt="${n.actor_username}">`
              : n.actor_username.charAt(0).toUpperCase());

        // Distinct Badge Type styles
        let badgeIcon = "";
        let badgeTypeClass = "other";
        if (n.type === "like") {
          badgeIcon = `<svg class="icon fill" viewBox="0 0 24 24" style="width: 10px; height: 10px; color: #ffffff;"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
          badgeTypeClass = "like";
        } else if (n.type === "comment") {
          badgeIcon = `<svg class="icon fill" viewBox="0 0 24 24" style="width: 10px; height: 10px; color: #ffffff;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;
          badgeTypeClass = "comment";
        } else if (n.type === "follow") {
          badgeIcon = `<svg class="icon" viewBox="0 0 24 24" style="width: 10px; height: 10px; stroke: #ffffff; stroke-width: 3;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
          badgeTypeClass = "follow";
        } else if (n.type === "message") {
          badgeIcon = `<svg class="icon" viewBox="0 0 24 24" style="width: 10px; height: 10px; stroke: #ffffff; stroke-width: 3;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`;
          badgeTypeClass = "message";
        } else {
          badgeIcon = `<svg class="icon" viewBox="0 0 24 24" style="width: 10px; height: 10px; stroke: #ffffff; stroke-width: 3;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`;
        }

        const thumbnailHtml = n.post_image_url
          ? `<div class="notification-post-thumbnail">
               <img src="${n.post_image_url}" alt="thumbnail">
             </div>`
          : "";

        return `
          <div class="notification-card ${activeClass}" onclick="handleNotificationClick(${n.id}, '${n.type}', ${n.post_id || 'null'}, ${n.actor_id || 'null'}, event)">
            <div style="position: relative; flex-shrink: 0; display: inline-flex;">
              <div class="avatar-circle">${actorAvatar}</div>
              <span class="notification-type-badge ${badgeTypeClass}">${badgeIcon}</span>
            </div>
            <div class="notification-card-content">
              <p class="notification-text">
                <span>${n.actor_username}</span> ${escapeHTML(n.message)}
              </p>
              <span class="notification-card-time">${formattedDate}</span>
            </div>
            ${thumbnailHtml}
            <button class="action-btn notification-close-btn" title="Dismiss" onclick="dismissNotification(${n.id}, event)" style="width: 32px; height: 32px; margin-left: 0.5rem; border-radius: 50%;">
              <svg class="icon" viewBox="0 0 24 24" style="width: 14px; height: 14px;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        `;
      }).join("");

    } catch (err) {
      console.error("Failed to load notifications list:", err);
      notificationsContainer.innerHTML = `<div class="alert alert-danger">Failed to load notifications. Please try again.</div>`;
    }
  }

  // Handle click on notification card
  window.handleNotificationClick = async (id, type, postId, actorId, event) => {
    // Avoid triggering when clicking close button
    if (event.target.classList.contains("notification-close-btn")) return;

    try {
      // Mark as read first
      await api.markNotificationAsRead(id);

      // Perform redirect based on types
      if (type === "like" || type === "comment") {
        if (postId) {
          window.location.href = `/index.html?postId=${postId}`;
        } else {
          window.location.href = "/index.html";
        }
      } else if (type === "follow") {
        if (actorId) {
          window.location.href = `/profile.html?id=${actorId}`;
        } else {
          window.location.href = "/profile.html";
        }
      } else if (type === "message") {
        window.location.href = "/index.html?chat=true";
      } else {
        window.location.href = "/index.html";
      }
    } catch (err) {
      console.error("Error handling notification click:", err);
    }
  };

  // Close/Dismiss single notification
  window.dismissNotification = async (id, event) => {
    event.stopPropagation();
    try {
      await api.markNotificationAsRead(id);
      loadNotificationsList();
      showToast("Notification marked as read", "success");
    } catch (err) {
      console.error("Failed to dismiss notification:", err);
    }
  };

  // Mark all notifications as read
  if (markAllBtn) {
    markAllBtn.addEventListener("click", async () => {
      try {
        await api.markAllNotificationsAsRead();
        showToast("All notifications marked as read", "success");
        loadNotificationsList();
      } catch (err) {
        console.error("Failed to mark all notifications as read:", err);
        showToast("Error updating notifications", "error");
      }
    });
  }

  // 7. Polling loops
  loadNotificationsList();
  setInterval(loadNotificationsList, 10000); // Poll notifications list

  syncGlobalChatBadge();
  setInterval(syncGlobalChatBadge, 15000); // Poll messages badge

  // ==========================================
  // UTILITY HELPERS
  // ==========================================
  function updateBadgeCounts(count) {
    const badge = document.getElementById("notifications-badge");
    const mobileBadge = document.getElementById("mobile-notifications-badge");

    if (count > 0) {
      if (badge) { badge.textContent = count; badge.classList.remove("hidden"); }
      if (mobileBadge) { mobileBadge.textContent = count; mobileBadge.classList.remove("hidden"); }
    } else {
      if (badge) badge.classList.add("hidden");
      if (mobileBadge) mobileBadge.classList.add("hidden");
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

  function renderAvatar(avatarEl, user) {
    if (!avatarEl) return;
    if (user.avatar && user.avatar.startsWith("http")) {
      avatarEl.innerHTML = `<img src="${user.avatar}" alt="${user.username}">`;
    } else {
      avatarEl.textContent = user.username.charAt(0).toUpperCase();
      avatarEl.innerHTML = user.username.charAt(0).toUpperCase();
    }
  }

  function initThemeToggle() {
    const toggle = () => {
      const currentTheme = document.documentElement.getAttribute("data-theme");
      const newTheme = currentTheme === "light" ? "dark" : "light";
      
      if (newTheme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
      } else {
        document.documentElement.removeAttribute("data-theme");
      }
      localStorage.setItem("theme", newTheme);
      
      const themeBtns = document.querySelectorAll("#theme-toggle, #mobile-theme-toggle");
      themeBtns.forEach(btn => {
        btn.textContent = newTheme === "light" ? "🌙" : "☀️";
      });
    };

    const themeBtns = document.querySelectorAll("#theme-toggle, #mobile-theme-toggle");
    const currentTheme = localStorage.getItem("theme") || "dark";
    themeBtns.forEach(btn => {
      btn.textContent = currentTheme === "light" ? "🌙" : "☀️";
      btn.addEventListener("click", toggle);
    });
  }

  async function loadSuggestions() {
    const container = document.getElementById("suggestions-container");
    if (!container) return;
    try {
      const suggestions = await api.request("/api/users/suggestions");
      if (suggestions.length === 0) {
        container.innerHTML = `<p class="empty-state" style="font-size:0.8rem; text-align:center;">No suggestions right now</p>`;
        return;
      }
      container.innerHTML = suggestions.map(u => {
        const avatar = u.avatar && u.avatar.startsWith("http")
          ? `<img src="${u.avatar}" alt="${u.username}">`
          : u.username.charAt(0).toUpperCase();
        return `
          <div class="suggestion-item">
            <a href="/profile.html?id=${u.id}">
              <div class="avatar-circle sm">${avatar}</div>
            </a>
            <div class="suggestion-info">
              <a href="/profile.html?id=${u.id}" class="suggestion-name">${escapeHTML(u.display_name || u.username)}</a>
              <span class="suggestion-handle">@${u.username}</span>
            </div>
            <button class="btn btn-secondary btn-sm" style="border-radius:20px;" onclick="followSuggestedUser(${u.id}, this)">Follow</button>
          </div>
        `;
      }).join("");
    } catch (err) {
      console.error(err);
    }
  }

  window.followSuggestedUser = async (userId, btnElement) => {
    try {
      await api.request(`/api/users/${userId}/follow`, { method: "POST" });
      btnElement.disabled = true;
      btnElement.textContent = "Following";
      showToast("Followed successfully!", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  async function loadTrendingPosts() {
    const container = document.getElementById("trending-container");
    if (!container) return;
    try {
      const posts = await api.getTrendingPosts();
      if (posts.length === 0) {
        container.innerHTML = `<p class="empty-state" style="font-size:0.8rem; text-align:center;">Quiet on feed today</p>`;
        return;
      }
      container.innerHTML = posts.map(p => {
        const title = p.content.length > 50 ? `${p.content.substring(0, 50)}...` : p.content;
        return `
          <div class="trending-item" onclick="window.location.href='/index.html?postId=${p.id}'">
            <span class="trending-item-title">${escapeHTML(title)}</span>
            <span class="trending-item-stats">${p.likes_count} likes • ${p.comments_count} comments</span>
          </div>
        `;
      }).join("");
    } catch (err) {
      console.error(err);
    }
  }

  function escapeHTML(str) {
    return str.replace(
      /[&<>'"]/g,
      tag => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
      }[tag] || tag)
    );
  }

  // Toasts
  function showToast(message, type = "info") {
    let toastContainer = document.getElementById("toast-container");
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.id = "toast-container";
      toastContainer.className = "toast-container";
      document.body.appendChild(toastContainer);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    let icon = "ℹ️";
    if (type === "success") icon = "✅";
    if (type === "error") icon = "❌";
    toast.innerHTML = `<span>${icon}</span> <span>${escapeHTML(message)}</span>`;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.animation = "toast-slide-in 0.3s reverse forwards";
      toast.addEventListener("animationend", () => { toast.remove(); });
    }, 3000);
  }
});
