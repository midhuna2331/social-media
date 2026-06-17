document.addEventListener("DOMContentLoaded", async () => {
  // Check auth first
  const currentUser = await api.checkAuth();
  if (!currentUser) return;

  // Retrieve user ID from URL params (fallbacks to current user)
  const urlParams = new URLSearchParams(window.location.search);
  let profileUserId = urlParams.get("id");
  if (!profileUserId) {
    profileUserId = currentUser.id;
  }
  const isOwnProfile = parseInt(profileUserId) === currentUser.id;

  // Cache DOM elements
  const logoutBtn = document.getElementById("logout-btn");
  const mobileLogoutBtn = document.getElementById("mobile-logout-btn");
  const sidebarAvatar = document.getElementById("sidebar-avatar");
  const sidebarUsername = document.getElementById("sidebar-username");
  const sidebarHandle = document.getElementById("sidebar-handle");
  const sidebarProfileLink = document.getElementById("sidebar-profile-link");
  const suggestionsContainer = document.getElementById("suggestions-container");

  const profileAvatar = document.getElementById("profile-avatar");
  const profileDisplayName = document.getElementById("profile-display-name");
  const profileHandle = document.getElementById("profile-handle");
  const profileDetailsGrid = document.getElementById("profile-details-grid");
  const profileBio = document.getElementById("profile-bio");
  const statsPosts = document.getElementById("stats-posts");
  const statsFollowers = document.getElementById("stats-followers");
  const statsFollowing = document.getElementById("stats-following");
  const statsLikes = document.getElementById("stats-likes");
  const postsFeedTitle = document.getElementById("posts-feed-title");
  const postsContainer = document.getElementById("profile-posts-grid");
  const actionBtnContainer = document.getElementById("profile-action-btn-container");

  // Modal elements
  const editModal = document.getElementById("edit-profile-modal");
  const editForm = document.getElementById("edit-profile-form");
  const editDisplayNameInput = document.getElementById("edit-display-name");
  const editBioInput = document.getElementById("edit-bio");
  const editAvatarInput = document.getElementById("edit-avatar");
  const editLocationInput = document.getElementById("edit-location");
  const editWebsiteInput = document.getElementById("edit-website");
  const closeModalBtn = document.getElementById("close-modal-btn");
  const cancelEditBtn = document.getElementById("cancel-edit-btn");
  const searchInput = document.getElementById("search-input");
  
  const navChat = document.getElementById("nav-chat");
  const navAdmin = document.getElementById("nav-admin");
  const mobileChatBtn = document.getElementById("mobile-chat-btn");
  
  let profileUserObj = null;

  // 1. Toast Helper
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

  // Show Admin Panel navigation link if admin
  if (currentUser.role === "admin" && navAdmin) {
    navAdmin.classList.remove("hidden");
  }

  // 2. Theme Toggle Controller
  function initThemeToggle() {
    const themeToggle = document.getElementById("theme-toggle");
    const mobileThemeToggle = document.getElementById("mobile-theme-toggle");
    
    function updateThemeButton(theme) {
      const icon = theme === "light" ? "🌙" : "☀️";
      if (themeToggle) themeToggle.textContent = icon;
      if (mobileThemeToggle) mobileThemeToggle.textContent = icon;
    }
    
    const currentTheme = localStorage.getItem("theme") || "dark";
    updateThemeButton(currentTheme);

    function toggle() {
      const activeTheme = localStorage.getItem("theme") || "dark";
      if (activeTheme === "dark") {
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem("theme", "light");
        updateThemeButton("light");
        showToast("Theme switched to Light mode", "success");
      } else {
        document.documentElement.removeAttribute("data-theme");
        localStorage.setItem("theme", "dark");
        updateThemeButton("dark");
        showToast("Theme switched to Dark mode", "success");
      }
    }

    if (themeToggle) themeToggle.addEventListener("click", toggle);
    if (mobileThemeToggle) mobileThemeToggle.addEventListener("click", toggle);
  }

  // 3. Notifications Badge Sync Controller
  async function initNotifications(currentUser) {
    const badge = document.getElementById("notifications-badge");
    const mobileBadge = document.getElementById("mobile-notifications-badge");

    async function refreshNotifications() {
      try {
        const items = await api.getNotifications();
        const unread = items.filter(n => !n.is_read);
        
        if (unread.length > 0) {
          if (badge) { badge.textContent = unread.length; badge.classList.remove("hidden"); }
          if (mobileBadge) { mobileBadge.textContent = unread.length; mobileBadge.classList.remove("hidden"); }
        } else {
          if (badge) badge.classList.add("hidden");
          if (mobileBadge) mobileBadge.classList.add("hidden");
        }
      } catch (err) {
        console.error("Failed to sync notifications count:", err);
      }
    }

    refreshNotifications();
    setInterval(refreshNotifications, 15000); // Poll notifications badge count
  }

  // 4. Render Avatar helper
  function renderAvatar(avatarEl, user) {
    if (!avatarEl) return;
    if (user.avatar && user.avatar.startsWith("http")) {
      avatarEl.innerHTML = `<img src="${user.avatar}" alt="${user.username}">`;
    } else if (user.avatar && user.avatar.startsWith("/")) {
      avatarEl.innerHTML = `<img src="${user.avatar}" alt="${user.username}">`;
    } else {
      avatarEl.textContent = user.username.charAt(0).toUpperCase();
    }
  }

  // Populate sidebar
  renderAvatar(sidebarAvatar, currentUser);
  if (sidebarUsername) sidebarUsername.textContent = currentUser.display_name || currentUser.username;
  if (sidebarHandle) sidebarHandle.textContent = `@${currentUser.username}`;
  if (sidebarProfileLink) sidebarProfileLink.href = `/profile.html?id=${currentUser.id}`;

  // Logout hooks
  function handleLogout() {
    api.clear();
    window.location.href = "/login.html";
  }
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener("click", handleLogout);

  // 5. Load Profile Info
  async function loadProfileInfo() {
    try {
      profileUserObj = await api.request(`/api/users/${profileUserId}`);
      
      // Render details
      renderAvatar(profileAvatar, profileUserObj);
      profileDisplayName.textContent = profileUserObj.display_name || profileUserObj.username;
      profileHandle.textContent = `@${profileUserObj.username}`;
      profileBio.textContent = profileUserObj.bio || "No bio available yet.";
      
      statsPosts.textContent = profileUserObj.posts_count;
      statsFollowers.textContent = profileUserObj.followers_count;
      statsFollowing.textContent = profileUserObj.following_count;
      statsLikes.textContent = profileUserObj.total_likes_received || 0;

      if (postsFeedTitle) postsFeedTitle.textContent = isOwnProfile ? "My Posts" : `${profileUserObj.username}'s Posts`;

      profileDetailsGrid.innerHTML = "";
      if (profileUserObj.location) {
        profileDetailsGrid.innerHTML += `
          <div class="profile-details-item" style="display: inline-flex; align-items: center;">
            <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px; margin-right:4px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span>${escapeHTML(profileUserObj.location)}</span>
          </div>
        `;
      }
      if (profileUserObj.website) {
        const displayUrl = profileUserObj.website.replace(/https?:\/\/(www\.)?/, "");
        profileDetailsGrid.innerHTML += `
          <div class="profile-details-item" style="display: inline-flex; align-items: center;">
            <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px; margin-right:4px;"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
            <a href="${escapeHTML(profileUserObj.website)}" target="_blank" rel="noopener noreferrer" style="color: var(--color-primary); font-weight:500;">${escapeHTML(displayUrl)}</a>
          </div>
        `;
      }

      renderActionBtn();
    } catch (err) {
      console.error(err);
      postsContainer.innerHTML = `<div class="alert alert-danger">Failed to load profile details.</div>`;
    }
  }

  // 6. Action Button Render (Edit Profile OR Follow + Block + Report User)
  function renderActionBtn() {
    actionBtnContainer.innerHTML = "";
    if (isOwnProfile) {
      const btn = document.createElement("button");
      btn.className = "secondary-btn";
      btn.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        <span>Edit Profile</span>
      `;
      btn.addEventListener("click", openEditModal);
      actionBtnContainer.appendChild(btn);
    } else {
      // 1. Follow/Unfollow button
      const followBtn = document.createElement("button");
      const isFollowing = profileUserObj.followed_by_me;
      followBtn.className = isFollowing ? "secondary-btn" : "primary-btn";
      
      const followIcon = isFollowing 
        ? `<svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px;"><polyline points="20 6 9 17 4 12"></polyline></svg>`
        : `<svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>`;
      
      followBtn.innerHTML = `
        ${followIcon}
        <span>${isFollowing ? "Following" : "Follow"}</span>
      `;
      followBtn.addEventListener("click", () => toggleFollow(followBtn));
      actionBtnContainer.appendChild(followBtn);

      // 2. Message button
      const messageBtn = document.createElement("button");
      messageBtn.className = "secondary-btn";
      messageBtn.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
        <span>Message</span>
      `;
      messageBtn.addEventListener("click", () => {
        window.location.href = `/index.html?chatUserId=${profileUserObj.id}`;
      });
      actionBtnContainer.appendChild(messageBtn);

      // 3. Block/Unblock button
      const blockBtn = document.createElement("button");
      const isBlocked = profileUserObj.blocked_by_me;
      blockBtn.className = "secondary-btn";
      blockBtn.style.color = isBlocked ? "var(--color-success)" : "var(--color-danger)";
      
      blockBtn.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px; stroke: currentColor;"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
        <span>${isBlocked ? "Unblock" : "Block"}</span>
      `;
      blockBtn.addEventListener("click", () => toggleBlock(blockBtn));
      actionBtnContainer.appendChild(blockBtn);

      // 4. Report User button
      const reportUserBtn = document.createElement("button");
      reportUserBtn.className = "secondary-btn";
      reportUserBtn.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px;"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
        <span>Report</span>
      `;
      reportUserBtn.addEventListener("click", () => {
        document.getElementById("report-user-id").value = profileUserObj.id;
        document.getElementById("report-post-id").value = "";
        document.getElementById("report-reason").value = "";
        document.getElementById("report-modal").classList.remove("hidden");
      });
      actionBtnContainer.appendChild(reportUserBtn);
    }
  }

  // Toggle Follow
  async function toggleFollow(btn) {
    btn.setAttribute("disabled", "true");
    const isFollowing = profileUserObj.followed_by_me;
    try {
      if (isFollowing) {
        await api.request(`/api/users/${profileUserId}/unfollow`, { method: "POST" });
        profileUserObj.followed_by_me = false;
        profileUserObj.followers_count = Math.max(0, profileUserObj.followers_count - 1);
        showToast("Unfollowed user", "success");
      } else {
        await api.request(`/api/users/${profileUserId}/follow`, { method: "POST" });
        profileUserObj.followed_by_me = true;
        profileUserObj.followers_count += 1;
        showToast("Following user", "success");
      }
      
      statsFollowers.textContent = profileUserObj.followers_count;
      renderActionBtn();
    } catch (err) {
      showToast(err.message || "Failed to update follow status", "error");
    } finally {
      btn.removeAttribute("disabled");
    }
  }

  // Toggle Block
  async function toggleBlock(btn) {
    btn.setAttribute("disabled", "true");
    const isBlocked = profileUserObj.blocked_by_me;
    try {
      if (isBlocked) {
        await api.unblockUser(profileUserId);
        profileUserObj.blocked_by_me = false;
        showToast("User unblocked successfully", "success");
      } else {
        await api.blockUser(profileUserId);
        profileUserObj.blocked_by_me = true;
        profileUserObj.followed_by_me = false;
        showToast("User blocked successfully. Mutual follows removed.", "success");
      }
      loadProfileInfo();
      loadUserPosts();
    } catch (err) {
      showToast(err.message || "Failed to update block status", "error");
    } finally {
      btn.removeAttribute("disabled");
    }
  }

  // Local Avatar Image Upload Handler
  const avatarFileInput = document.getElementById("edit-avatar-file-input");
  const avatarPreviewContainer = document.getElementById("avatar-upload-preview-container");
  const avatarPreview = document.getElementById("avatar-upload-preview");
  const removeAvatarUploadBtn = document.getElementById("remove-avatar-upload-btn");
  let uploadedAvatarUrl = "";

  if (avatarFileInput) {
    avatarFileInput.addEventListener("change", async () => {
      const file = avatarFileInput.files[0];
      if (!file) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        showToast("Only JPG, JPEG, PNG, and WEBP formats are allowed.", "error");
        avatarFileInput.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast("Maximum avatar file size allowed is 2MB.", "error");
        avatarFileInput.value = "";
        return;
      }

      const formData = new FormData();
      formData.append("image", file);

      try {
        showToast("Uploading local avatar...", "success");
        const result = await api.uploadImage(formData);
        uploadedAvatarUrl = result.filePath;
        avatarPreview.src = result.filePath;
        avatarPreviewContainer.classList.remove("hidden");
        editAvatarInput.value = result.filePath;
        showToast("Avatar uploaded successfully!", "success");
      } catch (err) {
        showToast(err.message || "Upload failed", "error");
        avatarFileInput.value = "";
      }
    });
  }

  if (removeAvatarUploadBtn) {
    removeAvatarUploadBtn.addEventListener("click", () => {
      uploadedAvatarUrl = "";
      if (avatarFileInput) avatarFileInput.value = "";
      avatarPreviewContainer.classList.add("hidden");
      avatarPreview.src = "";
      editAvatarInput.value = "";
    });
  }

  // Edit Profile Modal operations
  function openEditModal() {
    editDisplayNameInput.value = profileUserObj.display_name || "";
    editBioInput.value = profileUserObj.bio || "";
    editAvatarInput.value = profileUserObj.avatar || "";
    editLocationInput.value = profileUserObj.location || "";
    editWebsiteInput.value = profileUserObj.website || "";
    
    uploadedAvatarUrl = "";
    avatarPreviewContainer.classList.add("hidden");
    avatarPreview.src = "";
    if (avatarFileInput) avatarFileInput.value = "";

    editModal.classList.remove("hidden");
  }

  function closeEditModal() {
    editModal.classList.add("hidden");
  }

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeEditModal);
  if (cancelEditBtn) cancelEditBtn.addEventListener("click", closeEditModal);

  if (editModal) {
    editModal.addEventListener("click", (e) => {
      if (e.target === editModal) closeEditModal();
    });
  }

  if (editForm) {
    editForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const displayName = editDisplayNameInput.value.trim();
      const bio = editBioInput.value.trim();
      const avatar = uploadedAvatarUrl || editAvatarInput.value.trim();
      const location = editLocationInput.value.trim();
      const website = editWebsiteInput.value.trim();

      try {
        const data = await api.request("/api/users/profile", {
          method: "PUT",
          body: { displayName, bio, avatar, location, website },
        });

        closeEditModal();
        showToast("Profile updated successfully", "success");
        
        const localUserObj = api.getUser();
        localUserObj.avatar = avatar;
        localUserObj.display_name = displayName;
        api.setUser(localUserObj);

        loadProfileInfo();
        renderAvatar(sidebarAvatar, localUserObj);
        if (sidebarUsername) sidebarUsername.textContent = displayName || localUserObj.username;
      } catch (err) {
        showToast(err.message || "Failed to update profile", "error");
      }
    });
  }

  // 7. Render Loading Skeletons
  function renderSkeletons() {
    postsContainer.innerHTML = Array(2).fill(0).map(() => `
      <div class="card post-card skeleton-card" style="padding: 1.5rem;">
        <div class="post-header" style="border: none; margin-bottom: 1rem;">
          <div class="post-author-info">
            <div class="skeleton skeleton-avatar"></div>
            <div class="post-author-names" style="width: 120px; gap: 0.25rem; display: flex; flex-direction: column;">
              <div class="skeleton skeleton-text heading" style="width: 80%; margin: 0;"></div>
              <div class="skeleton skeleton-text short" style="width: 50%; margin: 0;"></div>
            </div>
          </div>
        </div>
        <div class="skeleton skeleton-text paragraph"></div>
        <div class="skeleton skeleton-text paragraph" style="width: 80%;"></div>
        <div class="skeleton skeleton-image" style="height: 180px;"></div>
      </div>
    `).join("");
  }

  // 8. Create Post Card HTML
  function createPostCardHTML(post) {
    const card = document.createElement("div");
    card.className = "card post-card";
    card.dataset.postId = post.id;

    const likedClass = post.liked_by_me ? "liked" : "";
    const bookmarkedClass = post.bookmarked_by_me ? "bookmarked" : "";
    const formattedDate = new Date(post.created_at).toLocaleDateString(undefined, {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });

    const userAvatarText = post.avatar && post.avatar.startsWith("http")
      ? `<img src="${post.avatar}" alt="${post.username}">`
      : (post.avatar && post.avatar.startsWith("/")
          ? `<img src="${post.avatar}" alt="${post.username}">`
          : post.username.charAt(0).toUpperCase());

    const imageHTML = post.image_url && post.image_url.trim().startsWith("/")
      ? `<div class="post-image-container"><img src="${post.image_url.trim()}" class="post-image" alt="Post Image"></div>`
      : (post.image_url && post.image_url.trim().startsWith("http")
          ? `<div class="post-image-container"><img src="${post.image_url.trim()}" class="post-image" alt="Post Image"></div>`
          : "");

    let postOptionsMenu = "";
    if (post.user_id === currentUser.id) {
      postOptionsMenu = `
        <div class="post-options-menu">
          <button class="options-btn" onclick="togglePostOptions(${post.id}, event)">⋮</button>
          <div id="options-dropdown-${post.id}" class="dropdown-menu hidden">
            <button class="dropdown-item" onclick="openEditPostModal(${post.id}, event)">✏️ Edit</button>
            <button class="dropdown-item danger" onclick="handleDeletePost(${post.id}, event)">🗑️ Delete</button>
          </div>
        </div>
      `;
    }

    const reportButtonHTML = post.user_id !== currentUser.id
      ? `<button class="action-btn report-btn" data-post-id="${post.id}" title="Report Post">⚠️</button>`
      : "";

    card.innerHTML = `
      <div class="post-header">
        <div class="post-author-info">
          <div class="avatar-circle sm">${userAvatarText}</div>
          <div class="post-author-names">
            <span class="post-author-name">${escapeHTML(post.display_name || post.username)}</span>
            <span class="post-time">${formattedDate}</span>
          </div>
        </div>
        ${postOptionsMenu}
      </div>
      <div class="post-content">${escapeHTML(post.content)}</div>
      ${imageHTML}
      <div class="post-actions">
        <button class="action-btn like-btn ${likedClass}" data-post-id="${post.id}" data-likes="${post.likes_count || 0}">
          <svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          <span class="like-count">${post.likes_count || 0}</span>
        </button>
        <button class="action-btn comment-toggle-btn" data-post-id="${post.id}">
          <svg viewBox="0 0 24 24"><path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/></svg>
          <span class="comment-count">${post.comments_count || 0}</span>
        </button>
        <button class="action-btn bookmark-btn ${bookmarkedClass}" data-post-id="${post.id}">
          <svg viewBox="0 0 24 24" style="stroke: currentColor; fill: none; stroke-width: 2;"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
        </button>
        ${reportButtonHTML}
      </div>
      <div class="comments-section hidden" id="comments-section-${post.id}">
        <div class="comment-input-wrapper">
          <div class="avatar-circle sm">${currentUser.username.charAt(0).toUpperCase()}</div>
          <input type="text" placeholder="Write a comment..." class="comment-input" data-post-id="${post.id}">
          <button class="btn btn-primary btn-sm send-comment-btn" data-post-id="${post.id}">Reply</button>
        </div>
        <div class="spinner sm hidden" id="comments-loader-${post.id}"></div>
        <div class="comments-list" id="comments-list-${post.id}"></div>
      </div>
    `;

    // Event bindings
    const likeBtn = card.querySelector(".like-btn");
    const commentToggleBtn = card.querySelector(".comment-toggle-btn");
    const bookmarkBtn = card.querySelector(".bookmark-btn");
    const sendCommentBtn = card.querySelector(".send-comment-btn");
    const commentInput = card.querySelector(".comment-input");
    const reportBtn = card.querySelector(".report-btn");

    likeBtn.addEventListener("click", () => toggleLike(likeBtn));
    commentToggleBtn.addEventListener("click", () => toggleComments(post.id));
    bookmarkBtn.addEventListener("click", () => toggleBookmark(bookmarkBtn));
    sendCommentBtn.addEventListener("click", () => submitComment(post.id, commentInput));
    commentInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") submitComment(post.id, commentInput);
    });

    if (reportBtn) {
      reportBtn.addEventListener("click", () => {
        document.getElementById("report-post-id").value = post.id;
        document.getElementById("report-user-id").value = "";
        document.getElementById("report-reason").value = "";
        document.getElementById("report-modal").classList.remove("hidden");
      });
    }

    return card;
  }

  // Like Toggle
  async function toggleLike(btn) {
    const postId = btn.dataset.postId;
    const isLiked = btn.classList.contains("liked");
    let likesCount = parseInt(btn.dataset.likes);
    const countSpan = btn.querySelector(".like-count");

    try {
      if (isLiked) {
        btn.classList.remove("liked");
        likesCount = Math.max(0, likesCount - 1);
        countSpan.textContent = likesCount;
        btn.dataset.likes = likesCount;
        await api.request(`/api/posts/${postId}/unlike`, { method: "POST" });
      } else {
        btn.classList.add("liked");
        likesCount += 1;
        countSpan.textContent = likesCount;
        btn.dataset.likes = likesCount;
        await api.request(`/api/posts/${postId}/like`, { method: "POST" });
      }
      loadProfileInfo(); // refresh likes received counter!
      loadTrendingPosts();
    } catch (err) {
      console.error(err);
      if (isLiked) {
        btn.classList.add("liked");
        countSpan.textContent = likesCount + 1;
      } else {
        btn.classList.remove("liked");
        countSpan.textContent = Math.max(0, likesCount - 1);
      }
      showToast(err.message || "Failed to process like", "error");
    }
  }

  // Bookmark Toggle
  async function toggleBookmark(btn) {
    const postId = btn.dataset.postId;
    const isBookmarked = btn.classList.contains("bookmarked");
    try {
      if (isBookmarked) {
        await api.unsavePost(postId);
        btn.classList.remove("bookmarked");
        showToast("Post removed from bookmarks", "success");
      } else {
        await api.savePost(postId);
        btn.classList.add("bookmarked");
        showToast("Post saved to bookmarks", "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to save bookmark", "error");
    }
  }

  // Toggle Comments
  async function toggleComments(postId) {
    const commentsSec = document.getElementById(`comments-section-${postId}`);
    const commentsList = document.getElementById(`comments-list-${postId}`);
    const loader = document.getElementById(`comments-loader-${postId}`);

    if (commentsSec.classList.contains("hidden")) {
      commentsSec.classList.remove("hidden");
      commentsList.innerHTML = "";
      loader.classList.remove("hidden");
      
      try {
        const comments = await api.request(`/api/posts/${postId}/comments`);
        loader.classList.add("hidden");
        
        if (comments.length === 0) {
          commentsList.innerHTML = `<p class="empty-state" style="padding: 1rem; font-size: 0.85rem;">No comments yet.</p>`;
        } else {
          comments.forEach(comment => {
            commentsList.appendChild(createCommentHTML(comment));
          });
        }
      } catch (err) {
        loader.classList.add("hidden");
        commentsList.innerHTML = `<p class="alert alert-danger" style="padding: 0.5rem; font-size: 0.85rem;">Failed to load comments</p>`;
      }
    } else {
      commentsSec.classList.add("hidden");
    }
  }

  // Comment Card HTML
  function createCommentHTML(comment) {
    const card = document.createElement("div");
    card.className = "comment-card";
    card.id = `comment-card-${comment.id}`;
    
    const userAvatarText = comment.avatar && comment.avatar.startsWith("http")
      ? `<img src="${comment.avatar}" alt="${comment.username}">`
      : (comment.avatar && comment.avatar.startsWith("/")
          ? `<img src="${comment.avatar}" alt="${comment.username}">`
          : comment.username.charAt(0).toUpperCase());

    const formattedDate = new Date(comment.created_at).toLocaleDateString(undefined, {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });

    let commentActions = "";
    if (comment.user_id === currentUser.id) {
      commentActions = `
        <div class="comment-options">
          <span class="comment-action-btn" onclick="openEditComment(${comment.id}, '${escapeHTML(comment.content)}')">✏️</span>
          <span class="comment-action-btn danger" onclick="handleDeleteComment(${comment.id}, ${comment.post_id})">🗑️</span>
        </div>
      `;
    }

    card.innerHTML = `
      <a href="/profile.html?id=${comment.user_id}">
        <div class="avatar-circle sm">${userAvatarText}</div>
      </a>
      <div class="comment-card-content">
        <div class="comment-card-header">
          <a href="/profile.html?id=${comment.user_id}" class="comment-username">${comment.username}</a>
          <span class="comment-date">${formattedDate}</span>
        </div>
        <div class="comment-text" id="comment-text-${comment.id}">${escapeHTML(comment.content)}</div>
      </div>
      ${commentActions}
    `;
    return card;
  }

  // Submit Comment
  async function submitComment(postId, inputEl) {
    const content = inputEl.value.trim();
    if (!content) return;

    inputEl.setAttribute("disabled", "true");
    try {
      const comment = await api.request(`/api/posts/${postId}/comments`, {
        method: "POST",
        body: { content },
      });

      inputEl.value = "";
      const commentsList = document.getElementById(`comments-list-${postId}`);
      
      const emptyText = commentsList.querySelector(".empty-state");
      if (emptyText) emptyText.remove();

      commentsList.appendChild(createCommentHTML(comment));
      showToast("Comment added", "success");

      const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
      const countSpan = card.querySelector(".comment-toggle-btn .comment-count");
      countSpan.textContent = parseInt(countSpan.textContent) + 1;
      loadTrendingPosts();
    } catch (err) {
      showToast(err.message || "Failed to post comment", "error");
    } finally {
      inputEl.removeAttribute("disabled");
      inputEl.focus();
    }
  }

  // Comment actions
  window.openEditComment = async (commentId, oldContent) => {
    const newContent = prompt("Edit comment:", oldContent);
    if (newContent === null) return;
    if (!newContent.trim()) {
      showToast("Comment content cannot be empty", "error");
      return;
    }

    try {
      const updatedComment = await api.editComment(commentId, newContent.trim());
      showToast("Comment updated successfully", "success");
      
      const textEl = document.getElementById(`comment-text-${commentId}`);
      if (textEl) textEl.textContent = updatedComment.content;
    } catch (err) {
      showToast(err.message || "Failed to edit comment", "error");
    }
  };

  window.handleDeleteComment = async (commentId, postId) => {
    if (confirm("Are you sure you want to delete this comment?")) {
      try {
        await api.deleteComment(commentId);
        showToast("Comment deleted successfully", "success");

        const commentCard = document.getElementById(`comment-card-${commentId}`);
        if (commentCard) {
          commentCard.remove();
          
          const postCard = document.querySelector(`.post-card[data-post-id="${postId}"]`);
          if (postCard) {
            const countSpan = postCard.querySelector(".comment-toggle-btn .comment-count");
            if (countSpan) {
              countSpan.textContent = Math.max(0, parseInt(countSpan.textContent) - 1);
            }
          }
        }
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to delete comment", "error");
      }
    }
  };

  // Post dropdown actions
  window.togglePostOptions = (postId, event) => {
    event.stopPropagation();
    document.querySelectorAll(".dropdown-menu").forEach(d => {
      if (d.id !== `options-dropdown-${postId}`) d.classList.add("hidden");
    });
    
    const dropdown = document.getElementById(`options-dropdown-${postId}`);
    if (dropdown) dropdown.classList.toggle("hidden");
  };

  document.addEventListener("click", () => {
    document.querySelectorAll(".dropdown-menu").forEach(d => d.classList.add("hidden"));
  });

  let activeEditingPostId = null;
  window.openEditPostModal = async (postId, event) => {
    event.stopPropagation();
    const dropdown = document.getElementById(`options-dropdown-${postId}`);
    if (dropdown) dropdown.classList.add("hidden");

    const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
    const contentText = card.querySelector(".post-content").innerText;
    
    const imageEl = card.querySelector(".post-image");
    const imageUrlVal = imageEl ? imageEl.src : "";

    activeEditingPostId = postId;
    editUploadedImageUrl = "";
    if (editFileInput) editFileInput.value = "";
    
    document.getElementById("edit-post-textarea").value = contentText;
    document.getElementById("edit-post-image-url").value = imageUrlVal;
    
    if (imageUrlVal) {
      editPreview.src = imageUrlVal;
      editPreviewContainer.classList.remove("hidden");
    } else {
      editPreviewContainer.classList.add("hidden");
      editPreview.src = "";
    }

    document.getElementById("edit-post-modal").classList.remove("hidden");
  };

  const closeEditPostBtn = document.getElementById("close-edit-post-btn");
  const cancelEditPostBtn = document.getElementById("cancel-edit-post-btn");
  const editPostForm = document.getElementById("edit-post-form");

  function closeEditPostModal() {
    document.getElementById("edit-post-modal").classList.add("hidden");
    activeEditingPostId = null;
  }

  if (closeEditPostBtn) closeEditPostBtn.addEventListener("click", closeEditPostModal);
  if (cancelEditPostBtn) cancelEditPostBtn.addEventListener("click", closeEditPostModal);

  // Edit Post Local Upload Handler inside Profile
  const editFileInput = document.getElementById("edit-post-file-input");
  const editPreviewContainer = document.getElementById("edit-image-upload-preview-container");
  const editPreview = document.getElementById("edit-image-upload-preview");
  const editRemoveBtn = document.getElementById("edit-remove-upload-btn");
  let editUploadedImageUrl = "";

  if (editFileInput) {
    editFileInput.addEventListener("change", async () => {
      const file = editFileInput.files[0];
      if (!file) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        showToast("Only JPEG, JPG, PNG, and WEBP are allowed.", "error");
        editFileInput.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast("Max size limit is 2MB.", "error");
        editFileInput.value = "";
        return;
      }

      const formData = new FormData();
      formData.append("image", file);

      try {
        showToast("Uploading local file...", "success");
        const result = await api.uploadImage(formData);
        editUploadedImageUrl = result.filePath;
        editPreview.src = result.filePath;
        editPreviewContainer.classList.remove("hidden");
        document.getElementById("edit-post-image-url").value = result.filePath;
        showToast("Image uploaded successfully!", "success");
      } catch (err) {
        showToast(err.message || "Upload failed", "error");
        editFileInput.value = "";
      }
    });
  }

  if (editRemoveBtn) {
    editRemoveBtn.addEventListener("click", () => {
      editUploadedImageUrl = "";
      if (editFileInput) editFileInput.value = "";
      editPreviewContainer.classList.add("hidden");
      editPreview.src = "";
      document.getElementById("edit-post-image-url").value = "";
    });
  }

  if (editPostForm) {
    editPostForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeEditingPostId) return;

      const content = document.getElementById("edit-post-textarea").value.trim();
      const imageUrl = editUploadedImageUrl || document.getElementById("edit-post-image-url").value.trim();

      try {
        const updatedPost = await api.editPost(activeEditingPostId, content, imageUrl);
        closeEditPostModal();
        showToast("Post updated successfully", "success");

        const card = document.querySelector(`.post-card[data-post-id="${updatedPost.id}"]`);
        if (card) {
          card.querySelector(".post-content").textContent = updatedPost.content;
          
          let imgContainer = card.querySelector(".post-image-container");
          if (updatedPost.image_url) {
            if (!imgContainer) {
              imgContainer = document.createElement("div");
              imgContainer.className = "post-image-container";
              imgContainer.innerHTML = `<img src="${updatedPost.image_url}" class="post-image" alt="Post Image">`;
              card.querySelector(".post-content").after(imgContainer);
            } else {
              imgContainer.querySelector(".post-image").src = updatedPost.image_url;
            }
          } else {
            if (imgContainer) imgContainer.remove();
          }
        }
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to edit post", "error");
      }
    });
  }

  window.handleDeletePost = async (postId, event) => {
    event.stopPropagation();
    const dropdown = document.getElementById(`options-dropdown-${postId}`);
    if (dropdown) dropdown.classList.add("hidden");

    if (confirm("Are you sure you want to delete this post?")) {
      try {
        await api.deletePost(postId);
        showToast("Post deleted successfully", "success");
        
        const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
        if (card) card.remove();
        
        loadProfileInfo();
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to delete post", "error");
      }
    }
  };

  // Report Modal Submit inside Profile
  const closeReportModalBtn = document.getElementById("close-report-modal-btn");
  const cancelReportBtn = document.getElementById("cancel-report-btn");
  const reportForm = document.getElementById("report-form");

  if (closeReportModalBtn) closeReportModalBtn.addEventListener("click", () => document.getElementById("report-modal").classList.add("hidden"));
  if (cancelReportBtn) cancelReportBtn.addEventListener("click", () => document.getElementById("report-modal").classList.add("hidden"));

  if (reportForm) {
    reportForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const postId = document.getElementById("report-post-id").value;
      const userId = document.getElementById("report-user-id").value;
      const reason = document.getElementById("report-reason").value.trim();

      if (!reason) {
        showToast("Please provide a reason", "error");
        return;
      }

      try {
        await api.fileReport(userId || null, postId || null, reason);
        document.getElementById("report-modal").classList.add("hidden");
        showToast("Report submitted successfully", "success");
      } catch (err) {
        showToast(err.message || "Failed to submit report", "error");
      }
    });
  }

  // 10. Active profile tab grid loading & rendering
  let activeTab = "posts"; // "posts" | "saved"
  let activeDetailPost = null;

  const tabPostsBtn = document.getElementById("tab-posts-btn");
  const tabSavedBtn = document.getElementById("tab-saved-btn");

  if (tabPostsBtn) {
    tabPostsBtn.addEventListener("click", () => {
      activeTab = "posts";
      tabPostsBtn.classList.add("active");
      if (tabSavedBtn) tabSavedBtn.classList.remove("active");
      loadActiveProfileTab();
    });
  }

  if (tabSavedBtn) {
    tabSavedBtn.addEventListener("click", () => {
      activeTab = "saved";
      tabSavedBtn.classList.add("active");
      if (tabPostsBtn) tabPostsBtn.classList.remove("active");
      loadActiveProfileTab();
    });
  }

  async function loadActiveProfileTab() {
    if (!postsContainer) return;
    postsContainer.innerHTML = `<div class="spinner"></div>`;

    try {
      let posts = [];
      if (activeTab === "posts") {
        posts = await api.request(`/api/users/${profileUserId}/posts`);
      } else {
        posts = await api.getSavedPosts();
      }
      renderPostsGrid(posts);
    } catch (err) {
      postsContainer.innerHTML = `<div class="alert alert-danger">Error loading posts: ${err.message}</div>`;
    }
  }

  function renderPostsGrid(posts) {
    if (!postsContainer) return;
    postsContainer.innerHTML = "";

    if (posts.length === 0) {
      postsContainer.style.display = "block"; // block layout for empty state
      postsContainer.innerHTML = `
        <div class="empty-state" style="padding: 3rem 1rem; text-align: center;">
          <span class="empty-state-icon">📭</span>
          <h3>No Posts Found</h3>
          <p>${activeTab === "posts" ? (isOwnProfile ? "Share photos or thoughts to build your feed." : "This user hasn't posted anything yet.") : "No bookmarked posts yet."}</p>
        </div>
      `;
      return;
    }

    postsContainer.style.display = "grid";
    postsContainer.style.gridTemplateColumns = "repeat(3, 1fr)";
    postsContainer.style.gap = "1.5rem";

    posts.forEach(post => {
      const card = document.createElement("div");
      card.className = "grid-post-card";
      
      const isImage = post.image_url && post.image_url.trim();
      const contentHTML = isImage
        ? `<img src="${post.image_url.trim()}" class="grid-post-image" alt="Profile post">`
        : `<div class="grid-post-placeholder">
             <span>${escapeHTML(post.content.length > 50 ? post.content.substring(0, 50) + "..." : post.content)}</span>
           </div>`;

      card.innerHTML = `
        ${contentHTML}
        <div class="grid-post-overlay">
          <div class="overlay-stat-item">
            <span>❤️</span>
            <span>${post.likes_count || 0}</span>
          </div>
          <div class="overlay-stat-item">
            <span>💬</span>
            <span>${post.comments_count || 0}</span>
          </div>
        </div>
      `;

      card.addEventListener("click", () => {
        openDetailModal(post);
      });

      postsContainer.appendChild(card);
    });
  }

  // Landscape Detail Modal Controllers
  async function openDetailModal(post) {
    activeDetailPost = post;
    const modal = document.getElementById("detail-post-modal");
    if (!modal) return;

    // Render media on left
    const mediaPane = document.getElementById("detail-modal-media-pane");
    if (mediaPane) {
      if (post.image_url && post.image_url.trim()) {
        mediaPane.innerHTML = `<img src="${post.image_url.trim()}" alt="Post image">`;
      } else {
        mediaPane.innerHTML = `
          <div class="explore-text-card" style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:2.5rem 1.5rem; width:100%; height:100%; text-align:center;">
            <p style="font-size:1.15rem; font-weight:700; line-height:1.6; color:#ffffff; margin-bottom:1rem;">${escapeHTML(post.content)}</p>
            <span style="font-size:0.8rem; opacity:0.8;">@${post.username}</span>
          </div>
        `;
      }
    }

    // Header username/avatar on right
    const headerAvatar = document.getElementById("detail-modal-header-avatar");
    const headerUsername = document.getElementById("detail-modal-header-username");
    
    const ownerAvatarText = post.avatar && post.avatar.startsWith("http")
      ? `<img src="${post.avatar}" alt="${post.username}">`
      : (post.avatar && post.avatar.startsWith("/")
          ? `<img src="${post.avatar}" alt="${post.username}">`
          : post.username.charAt(0).toUpperCase());

    if (headerAvatar) headerAvatar.innerHTML = ownerAvatarText;
    if (headerUsername) headerUsername.textContent = post.username;

    // Caption & info details
    const captionAuthor = document.getElementById("detail-modal-caption-author");
    const captionText = document.getElementById("detail-modal-caption-text");
    const postTime = document.getElementById("detail-modal-post-time");

    if (captionAuthor) captionAuthor.textContent = post.username;
    if (captionText) captionText.textContent = post.content;
    if (postTime) {
      postTime.textContent = new Date(post.created_at).toLocaleDateString(undefined, {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
      });
    }

    // Likes count & buttons
    const likeBtn = document.getElementById("detail-modal-like-btn");
    const bookmarkBtn = document.getElementById("detail-modal-bookmark-btn");
    const reportBtn = document.getElementById("detail-modal-report-btn");
    const deleteBtn = document.getElementById("detail-modal-delete-btn");
    const likesLabel = document.getElementById("detail-modal-likes-count");

    if (likesLabel) likesLabel.textContent = `${post.likes_count || 0} likes`;

    // Button states
    if (likeBtn) {
      const svg = likeBtn.querySelector("svg");
      if (post.liked_by_me) {
        likeBtn.classList.add("liked");
        if (svg) svg.classList.add("fill");
      } else {
        likeBtn.classList.remove("liked");
        if (svg) svg.classList.remove("fill");
      }
    }
    if (bookmarkBtn) {
      const svg = bookmarkBtn.querySelector("svg");
      if (post.bookmarked_by_me) {
        bookmarkBtn.classList.add("bookmarked");
        if (svg) svg.classList.add("fill");
      } else {
        bookmarkBtn.classList.remove("bookmarked");
        if (svg) svg.classList.remove("fill");
      }
    }

    if (reportBtn) {
      reportBtn.style.display = post.user_id === currentUser.id ? "none" : "block";
    }

    if (deleteBtn) {
      deleteBtn.style.display = post.user_id === currentUser.id ? "block" : "none";
    }

    // Comments load
    await loadDetailModalComments(post.id);

    modal.classList.remove("hidden");
  }

  async function loadDetailModalComments(postId) {
    const commentsLog = document.getElementById("detail-modal-comments-log");
    if (!commentsLog) return;
    commentsLog.innerHTML = `<div class="spinner sm"></div>`;

    try {
      const comments = await api.request(`/api/posts/${postId}/comments`);
      commentsLog.innerHTML = "";

      if (comments.length === 0) {
        commentsLog.innerHTML = `<p style="color:var(--color-text-muted); font-size:0.85rem; font-style:italic; padding:1rem 0;">No comments yet.</p>`;
        return;
      }

      comments.forEach(comment => {
        const item = document.createElement("div");
        item.className = "detail-comment-item";
        item.id = `detail-comment-${comment.id}`;
        
        const commenterAvatarText = comment.avatar && comment.avatar.startsWith("http")
          ? `<img src="${comment.avatar}" alt="${comment.username}">`
          : (comment.avatar && comment.avatar.startsWith("/")
              ? `<img src="${comment.avatar}" alt="${comment.username}">`
              : comment.username.charAt(0).toUpperCase());

        let commentDeleteHTML = "";
        if (comment.user_id === currentUser.id) {
          commentDeleteHTML = `<span style="margin-left:auto; cursor:pointer; font-size:0.75rem;" onclick="handleDeleteDetailComment(${comment.id}, ${postId})">🗑️</span>`;
        }

        item.innerHTML = `
          <div class="avatar-circle sm">${commenterAvatarText}</div>
          <div class="detail-comment-item-body" style="flex-grow:1;">
            <span class="detail-comment-author">${escapeHTML(comment.username)}</span>
            <span>${escapeHTML(comment.content)}</span>
            <span class="detail-comment-time">${new Date(comment.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          </div>
          ${commentDeleteHTML}
        `;
        commentsLog.appendChild(item);
      });
    } catch (e) {
      commentsLog.innerHTML = `<p style="color:var(--color-danger); font-size:0.8rem;">Failed to load comments</p>`;
    }
  }

  window.handleDeleteDetailComment = async (commentId, postId) => {
    if (confirm("Delete this comment?")) {
      try {
        await api.deleteComment(commentId);
        showToast("Comment deleted", "success");
        await loadDetailModalComments(postId);
        loadActiveProfileTab();
      } catch (err) {
        showToast("Failed to delete comment", "error");
      }
    }
  };

  function closeDetailModal() {
    const modal = document.getElementById("detail-post-modal");
    if (modal) modal.classList.add("hidden");
    activeDetailPost = null;
  }

  const closeDetailModalBtn = document.getElementById("close-detail-modal-btn");
  if (closeDetailModalBtn) closeDetailModalBtn.addEventListener("click", closeDetailModal);

  // Like Toggle inside modal
  const detailLikeBtn = document.getElementById("detail-modal-like-btn");
  if (detailLikeBtn) {
    detailLikeBtn.addEventListener("click", async () => {
      if (!activeDetailPost) return;
      const isLiked = activeDetailPost.liked_by_me;
      const svg = detailLikeBtn.querySelector("svg");
      try {
        if (isLiked) {
          activeDetailPost.liked_by_me = false;
          activeDetailPost.likes_count = Math.max(0, activeDetailPost.likes_count - 1);
          detailLikeBtn.classList.remove("liked");
          if (svg) svg.classList.remove("fill");
          await api.request(`/api/posts/${activeDetailPost.id}/unlike`, { method: "POST" });
        } else {
          activeDetailPost.liked_by_me = true;
          activeDetailPost.likes_count += 1;
          detailLikeBtn.classList.add("liked");
          if (svg) svg.classList.add("fill");
          await api.request(`/api/posts/${activeDetailPost.id}/like`, { method: "POST" });
        }
        const likesLabel = document.getElementById("detail-modal-likes-count");
        if (likesLabel) likesLabel.textContent = `${activeDetailPost.likes_count} likes`;
        
        loadActiveProfileTab();
      } catch (e) {
        showToast("Failed to update like status", "error");
      }
    });
  }

  // Bookmark Toggle inside modal
  const detailBookmarkBtn = document.getElementById("detail-modal-bookmark-btn");
  if (detailBookmarkBtn) {
    detailBookmarkBtn.addEventListener("click", async () => {
      if (!activeDetailPost) return;
      const isBookmarked = activeDetailPost.bookmarked_by_me;
      const svg = detailBookmarkBtn.querySelector("svg");
      try {
        if (isBookmarked) {
          activeDetailPost.bookmarked_by_me = false;
          detailBookmarkBtn.classList.remove("bookmarked");
          if (svg) svg.classList.remove("fill");
          await api.unsavePost(activeDetailPost.id);
        } else {
          activeDetailPost.bookmarked_by_me = true;
          detailBookmarkBtn.classList.add("bookmarked");
          if (svg) svg.classList.add("fill");
          await api.savePost(activeDetailPost.id);
        }
        
        loadActiveProfileTab();
      } catch (e) {
        showToast("Failed to update bookmark", "error");
      }
    });
  }

  // Report inside modal
  const detailReportBtn = document.getElementById("detail-modal-report-btn");
  if (detailReportBtn) {
    detailReportBtn.addEventListener("click", () => {
      if (!activeDetailPost) return;
      document.getElementById("report-post-id").value = activeDetailPost.id;
      document.getElementById("report-user-id").value = "";
      document.getElementById("report-reason").value = "";
      document.getElementById("report-modal").classList.remove("hidden");
    });
  }

  // Delete inside modal
  const detailDeleteBtn = document.getElementById("detail-modal-delete-btn");
  if (detailDeleteBtn) {
    detailDeleteBtn.addEventListener("click", async () => {
      if (!activeDetailPost) return;
      if (confirm("Are you sure you want to delete this post?")) {
        try {
          await api.deletePost(activeDetailPost.id);
          showToast("Post deleted successfully", "success");
          closeDetailModal();
          loadProfileInfo();
          loadActiveProfileTab();
        } catch (e) {
          showToast("Failed to delete post", "error");
        }
      }
    });
  }

  // Comment Form Submit inside modal
  const detailCommentForm = document.getElementById("detail-modal-comment-form");
  const detailCommentInput = document.getElementById("detail-modal-comment-input");
  if (detailCommentForm) {
    detailCommentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeDetailPost) return;
      const content = detailCommentInput.value.trim();
      if (!content) return;

      detailCommentInput.setAttribute("disabled", "true");
      try {
        await api.request(`/api/posts/${activeDetailPost.id}/comments`, {
          method: "POST",
          body: { content },
        });
        detailCommentInput.value = "";
        await loadDetailModalComments(activeDetailPost.id);
        loadActiveProfileTab();
      } catch (err) {
        showToast("Failed to add comment", "error");
      } finally {
        detailCommentInput.removeAttribute("disabled");
        detailCommentInput.focus();
      }
    });
  }

  // 11. Load Suggestions
  async function loadSuggestions() {
    try {
      const suggestions = await api.request("/api/users/suggestions");
      suggestionsContainer.innerHTML = "";

      if (suggestions.length === 0) {
        suggestionsContainer.innerHTML = `<p class="empty-state" style="padding:1rem; font-size:0.85rem;">No new suggestions available.</p>`;
        return;
      }

      suggestions.forEach(user => {
        const row = document.createElement("div");
        row.className = "suggested-user-row";
        const avatarText = user.avatar && user.avatar.startsWith("http")
          ? `<img src="${user.avatar}" alt="${user.username}">`
          : user.username.charAt(0).toUpperCase();

        row.innerHTML = `
          <div class="suggested-user-info" style="min-width:0;">
            <a href="/profile.html?id=${user.id}">
              <div class="avatar-circle sm">${avatarText}</div>
            </a>
            <div class="suggested-user-details" style="min-width:0;">
              <a href="/profile.html?id=${user.id}" class="suggested-name">${escapeHTML(user.display_name || user.username)}</a>
              <span class="suggested-handle" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">@${user.username}</span>
            </div>
          </div>
          <button class="btn btn-primary btn-sm follow-btn" data-user-id="${user.id}">Follow</button>
        `;

        const followBtn = row.querySelector(".follow-btn");
        followBtn.addEventListener("click", () => handleFollow(user.id, followBtn));

        suggestionsContainer.appendChild(row);
      });
    } catch (err) {
      suggestionsContainer.innerHTML = `<p style="color:var(--color-danger); font-size:0.8rem; padding:1rem;">Failed to load suggestions</p>`;
    }
  }

  async function handleFollow(userId, btn) {
    btn.setAttribute("disabled", "true");
    try {
      await api.request(`/api/users/${userId}/follow`, { method: "POST" });
      btn.textContent = "Following";
      btn.classList.replace("btn-primary", "btn-secondary");
      showToast("Successfully followed user", "success");
      
      setTimeout(() => {
        loadSuggestions();
        if (userId === parseInt(profileUserId) || isOwnProfile) {
          loadProfileInfo();
        }
      }, 500);
    } catch (err) {
      showToast(err.message || "Failed to follow user", "error");
      btn.removeAttribute("disabled");
    }
  }

  // 12. Load Trending Section
  async function loadTrendingPosts() {
    const container = document.getElementById("trending-container");
    if (!container) return;
    
    try {
      const posts = await api.getTrendingPosts();
      container.innerHTML = "";
      
      if (posts.length === 0) {
        container.innerHTML = `<p class="empty-state" style="padding:1rem; font-size:0.85rem;">No trending posts yet.</p>`;
        return;
      }
      
      posts.forEach(post => {
        const item = document.createElement("div");
        item.className = "trending-item";
        item.addEventListener("click", () => {
          window.location.href = `/index.html?postId=${post.id}`;
        });
        
        const totalEngagement = (post.likes_count || 0) + (post.comments_count || 0);
        
        item.innerHTML = `
          <span class="trending-post-title">${escapeHTML(post.content)}</span>
          <span class="trending-stats">${totalEngagement} engagement • @${post.username}</span>
        `;
        container.appendChild(item);
      });
    } catch (err) {
      container.innerHTML = `<p style="color:var(--color-danger); font-size:0.8rem; padding:1rem;">Failed to load trending posts</p>`;
    }
  }

  // 13. Search redirect
  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        const q = searchInput.value.trim();
        if (q) {
          window.location.href = `/index.html?search=${encodeURIComponent(q)}`;
        }
      }
    });
  }

  // Sidebar link actions redirecting to feed
  const navSaved = document.getElementById("nav-saved");
  if (navSaved) {
    navSaved.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "/index.html?saved=true";
    });
  }

  if (navChat) {
    navChat.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "/index.html?chatUserId=inbox";
    });
  }
  if (mobileChatBtn) {
    mobileChatBtn.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "/index.html?chatUserId=inbox";
    });
  }

  // Global Chat Badge sync (updates badge inside profile navigation too!)
  async function syncGlobalChatBadge() {
    try {
      const res = await api.getChatUnreadCount();
      const count = res.unreadCount;
      const badge = document.getElementById("chat-badge");
      const mobileBadge = document.getElementById("mobile-chat-badge");

      if (count > 0) {
        if (badge) { badge.textContent = count; badge.classList.remove("hidden"); }
        if (mobileBadge) { mobileBadge.textContent = count; mobileBadge.classList.remove("hidden"); }
      } else {
        if (badge) badge.classList.add("hidden");
        if (mobileBadge) mobileBadge.classList.add("hidden");
      }
    } catch (e) {
      console.error("Failed to sync chat badge:", e);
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

  // Initial load
  initThemeToggle();
  initNotifications(currentUser);
  await loadProfileInfo();
  await loadActiveProfileTab();
  await loadSuggestions();
  await loadTrendingPosts();
  syncGlobalChatBadge();
  setInterval(syncGlobalChatBadge, 15000);
});
