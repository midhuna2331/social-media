document.addEventListener("DOMContentLoaded", async () => {
  // Check auth first
  const currentUser = await api.checkAuth();
  if (!currentUser) return;

  // Cache DOM elements
  const logoutBtn = document.getElementById("logout-btn");
  const mobileLogoutBtn = document.getElementById("mobile-logout-btn");
  const sidebarAvatar = document.getElementById("sidebar-avatar");
  const sidebarUsername = document.getElementById("sidebar-username");
  const sidebarHandle = document.getElementById("sidebar-handle");
  const createPostAvatar = document.getElementById("create-post-avatar");
  const mobileNavAvatar = document.getElementById("mobile-nav-avatar");
  const sidebarProfileLink = document.getElementById("sidebar-profile-link");
  
  const postTextarea = document.getElementById("post-textarea");
  const postImageUrlInput = document.getElementById("post-image-url");
  const submitPostBtn = document.getElementById("submit-post-btn");
  const charCount = document.querySelector(".char-count");
  const postsContainer = document.getElementById("posts-container");
  const suggestionsContainer = document.getElementById("suggestions-container");

  const navHome = document.getElementById("nav-home");
  const navSaved = document.getElementById("nav-saved");
  const navChat = document.getElementById("nav-chat");
  const navAdmin = document.getElementById("nav-admin");
  const mobileHomeBtn = document.getElementById("mobile-home-btn");
  const mobileSavedBtn = document.getElementById("mobile-saved-btn");
  const mobileChatBtn = document.getElementById("mobile-chat-btn");
  const searchInput = document.getElementById("search-input");
  
  const chatFeedContainer = document.getElementById("chat-feed-container");
  
  let activeFeedType = "home"; // "home" | "saved" | "search" | "chat"
  let searchQuery = "";
  let activeChatUserId = null;
  let chatPollInterval = null;

  // 1. Toast Notification Helper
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

  // Show Admin Panel navigation option if admin user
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
    } else {
      avatarEl.textContent = user.username.charAt(0).toUpperCase();
    }
  }

  // Populate sidebar/header user info
  renderAvatar(sidebarAvatar, currentUser);
  renderAvatar(createPostAvatar, currentUser);
  renderAvatar(mobileNavAvatar, currentUser);
  
  if (sidebarUsername) sidebarUsername.textContent = currentUser.display_name || currentUser.username;
  if (sidebarHandle) sidebarHandle.textContent = `@${currentUser.username}`;
  if (sidebarProfileLink) sidebarProfileLink.href = `/profile.html?id=${currentUser.id}`;

  // Logout hook
  function handleLogout() {
    api.clear();
    window.location.href = "/login.html";
  }
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener("click", handleLogout);

  // Character count validation in composer
  if (postTextarea) {
    postTextarea.addEventListener("input", () => {
      const len = postTextarea.value.length;
      charCount.textContent = `${len} / 280`;
      
      if (len > 0 && len <= 280) {
        submitPostBtn.removeAttribute("disabled");
        charCount.style.color = "var(--color-text-muted)";
      } else {
        submitPostBtn.setAttribute("disabled", "true");
        if (len > 280) {
          charCount.style.color = "var(--color-danger)";
        }
      }
    });
  }

  // 5. Local Image Upload Handlers
  const postFileInput = document.getElementById("post-file-input");
  const imgPreviewContainer = document.getElementById("image-upload-preview-container");
  const imgPreview = document.getElementById("image-upload-preview");
  const removeUploadBtn = document.getElementById("remove-upload-btn");
  let uploadedImageUrl = "";

  if (postFileInput) {
    postFileInput.addEventListener("change", async () => {
      const file = postFileInput.files[0];
      if (!file) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        showToast("Only JPG, JPEG, PNG, and WEBP formats are allowed.", "error");
        postFileInput.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast("Maximum file size allowed is 2MB.", "error");
        postFileInput.value = "";
        return;
      }

      const formData = new FormData();
      formData.append("image", file);

      try {
        showToast("Uploading local file...", "success");
        const result = await api.uploadImage(formData);
        uploadedImageUrl = result.filePath;
        imgPreview.src = result.filePath;
        imgPreviewContainer.classList.remove("hidden");
        showToast("Image uploaded successfully!", "success");
      } catch (err) {
        showToast(err.message || "Upload failed", "error");
        postFileInput.value = "";
      }
    });
  }

  if (removeUploadBtn) {
    removeUploadBtn.addEventListener("click", () => {
      uploadedImageUrl = "";
      if (postFileInput) postFileInput.value = "";
      imgPreviewContainer.classList.add("hidden");
      imgPreview.src = "";
      showToast("Attachment removed", "success");
    });
  }

  // Edit Post Local Upload Handler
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
        showToast("Only JPG, JPEG, PNG, and WEBP formats are allowed.", "error");
        editFileInput.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast("Maximum file size allowed is 2MB.", "error");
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

  // 6. Submit new post (Text & Image Upload/URL)
  if (submitPostBtn) {
    submitPostBtn.addEventListener("click", async () => {
      const content = postTextarea.value.trim();
      const imageUrl = uploadedImageUrl || (postImageUrlInput ? postImageUrlInput.value.trim() : "");
      
      if (!content) return;
      
      submitPostBtn.setAttribute("disabled", "true");
      try {
        const post = await api.request("/api/posts", {
          method: "POST",
          body: { content, imageUrl },
        });

        // Clear composer state
        postTextarea.value = "";
        if (postImageUrlInput) postImageUrlInput.value = "";
        uploadedImageUrl = "";
        if (postFileInput) postFileInput.value = "";
        if (imgPreviewContainer) imgPreviewContainer.classList.add("hidden");
        charCount.textContent = "0 / 280";
        submitPostBtn.setAttribute("disabled", "true");
        
        showToast("Post created successfully", "success");

        // Prepend post
        const postElement = createPostCardHTML(post);
        const firstPost = postsContainer.firstElementChild;
        if (firstPost && firstPost.classList && !firstPost.classList.contains("empty-state")) {
          postsContainer.insertBefore(postElement, firstPost);
        } else {
          postsContainer.innerHTML = "";
          postsContainer.appendChild(postElement);
        }
        
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to create post", "error");
      } finally {
        submitPostBtn.removeAttribute("disabled");
      }
    });
  }

  // 7. Render Loading Skeletons
  function renderSkeletons() {
    postsContainer.innerHTML = Array(3).fill(0).map(() => `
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

  // 8. Stories Row Loader & Viewer
  async function loadStories() {
    const storiesContainer = document.getElementById("stories-container");
    if (!storiesContainer) return;
    try {
      const suggestions = await api.request("/api/users/suggestions");
      storiesContainer.innerHTML = "";
      
      // Self Story
      const selfAvatarText = currentUser.avatar && currentUser.avatar.startsWith("http")
        ? `<img src="${currentUser.avatar}" alt="${currentUser.username}">`
        : (currentUser.avatar && currentUser.avatar.startsWith("/")
            ? `<img src="${currentUser.avatar}" alt="${currentUser.username}">`
            : currentUser.username.charAt(0).toUpperCase());
      const selfStory = document.createElement("div");
      selfStory.className = "story-item self-story";
      selfStory.innerHTML = `
        <div class="story-ring" style="background: var(--color-border);">
          <div class="avatar-circle">${selfAvatarText}</div>
        </div>
        <span class="story-username">Your Story</span>
      `;
      selfStory.addEventListener("click", () => openStoryModal(currentUser));
      storiesContainer.appendChild(selfStory);

      // Suggestions as stories
      suggestions.forEach(user => {
        const actorAvatar = user.avatar && user.avatar.startsWith("http")
          ? `<img src="${user.avatar}" alt="${user.username}">`
          : (user.avatar && user.avatar.startsWith("/")
              ? `<img src="${user.avatar}" alt="${user.username}">`
              : user.username.charAt(0).toUpperCase());
              
        const item = document.createElement("div");
        item.className = "story-item";
        item.innerHTML = `
          <div class="story-ring">
            <div class="avatar-circle">${actorAvatar}</div>
          </div>
          <span class="story-username">${escapeHTML(user.username)}</span>
        `;
        item.addEventListener("click", () => openStoryModal(user));
        storiesContainer.appendChild(item);
      });
    } catch (err) {
      console.error("Failed to load stories:", err);
    }
  }

  function openStoryModal(user) {
    const modal = document.getElementById("story-modal");
    if (!modal) return;

    const avatar = document.getElementById("story-modal-avatar");
    const name = document.getElementById("story-modal-name");
    const handle = document.getElementById("story-modal-handle");
    const bio = document.getElementById("story-modal-bio");
    const profileLink = document.getElementById("story-modal-profile-link");

    renderAvatar(avatar, user);
    if (name) name.textContent = user.display_name || user.username;
    if (handle) handle.textContent = `@${user.username}`;
    if (bio) bio.textContent = user.bio || "No bio available yet.";
    if (profileLink) profileLink.href = `/profile.html?id=${user.id}`;

    modal.classList.remove("hidden");
  }

  const closeStoryModalBtn = document.getElementById("close-story-modal-btn");
  if (closeStoryModalBtn) {
    closeStoryModalBtn.addEventListener("click", () => {
      const modal = document.getElementById("story-modal");
      if (modal) modal.classList.add("hidden");
    });
  }

  // 9. Post Card Builders
  function createPostCardHTML(post) {
    const card = document.createElement("div");
    card.className = "card post-card";
    card.dataset.postId = post.id;

    // Check query params highlight
    const urlParams = new URLSearchParams(window.location.search);
    const filterPostId = urlParams.get("postId");
    if (filterPostId && parseInt(filterPostId) === post.id) {
      card.style.borderColor = "var(--color-primary)";
    }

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

    const imageHTML = post.image_url && post.image_url.trim()
      ? `<div class="post-image-container">
           <img src="${post.image_url.trim()}" class="post-image" alt="Post Image">
         </div>`
      : `<div class="post-content" style="padding: 2.25rem 1.5rem; font-size: 1.05rem; font-weight: 500; text-align: center; border-bottom: 1px solid var(--color-border); background: var(--bg-surface-hover);">${escapeHTML(post.content)}</div>`;

    // Options dropdown for owner
    let postOptionsMenu = "";
    if (post.user_id === currentUser.id) {
      postOptionsMenu = `
        <div class="post-options-menu" style="margin-left: auto;">
          <button class="options-btn icon-btn" onclick="togglePostOptions(${post.id}, event)" title="Options" style="width: 32px; height: 32px;">
            <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
          </button>
          <div id="options-dropdown-${post.id}" class="dropdown-menu hidden">
            <button class="dropdown-item" onclick="openEditPostModal(${post.id}, event)">
              <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px; margin-right:6px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              <span>Edit</span>
            </button>
            <button class="dropdown-item danger" onclick="handleDeletePost(${post.id}, event)">
              <svg class="icon" viewBox="0 0 24 24" style="width:16px; height:16px; margin-right:6px; stroke:var(--color-danger);"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              <span>Delete</span>
            </button>
          </div>
        </div>
      `;
    }

    // Report button for other users' content
    const reportButtonHTML = post.user_id !== currentUser.id
      ? `<button class="action-btn report-btn" data-post-id="${post.id}" title="Report Post" style="margin-left: auto;">
          <svg class="icon" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
        </button>`
      : "";

    card.innerHTML = `
      <div class="post-header">
        <a href="/profile.html?id=${post.user_id}">
          <div class="avatar-circle sm">${userAvatarText}</div>
        </a>
        <div class="post-author-info" style="margin-left: 0.5rem; display: flex; flex-direction: column;">
          <a href="/profile.html?id=${post.user_id}" class="post-author-name">${escapeHTML(post.display_name || post.username)}</a>
          <span class="post-time">${formattedDate}</span>
        </div>
        ${postOptionsMenu}
      </div>

      ${imageHTML}

      <div class="post-actions">
        <button class="action-btn like-btn ${likedClass}" data-post-id="${post.id}" data-likes="${post.likes_count || 0}" title="Like">
          <svg class="icon ${post.liked_by_me ? 'fill' : ''}" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        </button>
        <button class="action-btn comment-toggle-btn" data-post-id="${post.id}" title="Comment">
          <svg class="icon" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
        </button>
        <button class="action-btn share-btn" data-post-id="${post.id}" title="Copy Link">
          <svg class="icon" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
        </button>
        <button class="action-btn bookmark-btn ${bookmarkedClass}" data-post-id="${post.id}" title="Save">
          <svg class="icon ${post.bookmarked_by_me ? 'fill' : ''}" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
        </button>
        ${reportButtonHTML}
      </div>

      <div class="post-likes-count">
        <span class="like-count">${post.likes_count || 0}</span> likes
      </div>

      <div class="post-caption-block">
        <a href="/profile.html?id=${post.user_id}" class="post-caption-username">${escapeHTML(post.username)}</a>
        <span class="post-caption-text">${escapeHTML(post.content)}</span>
      </div>

      <div class="post-comments-preview-link" id="comments-preview-${post.id}">
        View comments (<span class="comment-count">${post.comments_count || 0}</span>)
      </div>

      <div class="comments-section hidden" id="comments-section-${post.id}">
        <div class="spinner sm hidden" id="comments-loader-${post.id}"></div>
        <div class="comments-list" id="comments-list-${post.id}"></div>
      </div>

      <form class="post-inline-comment-form" id="inline-comment-form-${post.id}">
        <input type="text" placeholder="Add a comment..." class="inline-comment-input" data-post-id="${post.id}" required>
        <button type="submit" class="post-inline-comment-btn" data-post-id="${post.id}">Post</button>
      </form>
    `;

    // Hook up elements
    const likeBtn = card.querySelector(".like-btn");
    const commentToggleBtn = card.querySelector(".comment-toggle-btn");
    const previewLink = card.querySelector(`#comments-preview-${post.id}`);
    const bookmarkBtn = card.querySelector(".bookmark-btn");
    const shareBtn = card.querySelector(".share-btn");
    const inlineCommentForm = card.querySelector(`#inline-comment-form-${post.id}`);
    const inlineCommentInput = card.querySelector(".inline-comment-input");
    const reportBtn = card.querySelector(".report-btn");

    likeBtn.addEventListener("click", () => toggleLike(likeBtn));
    commentToggleBtn.addEventListener("click", () => toggleComments(post.id));
    if (previewLink) previewLink.addEventListener("click", () => toggleComments(post.id));
    bookmarkBtn.addEventListener("click", () => toggleBookmark(bookmarkBtn));

    if (shareBtn) {
      shareBtn.addEventListener("click", () => {
        const postLink = `${window.location.origin}/index.html?postId=${post.id}`;
        navigator.clipboard.writeText(postLink).then(() => {
          showToast("Post link copied to clipboard!", "success");
        }).catch(() => {
          showToast("Failed to copy link", "error");
        });
      });
    }

    if (inlineCommentForm) {
      inlineCommentForm.addEventListener("submit", (e) => {
        e.preventDefault();
        submitInlineComment(post.id, inlineCommentInput);
      });
    }

    // Like Double Click Animation Setup
    const imageContainer = card.querySelector(".post-image-container");
    if (imageContainer) {
      const heartOverlay = document.createElement("div");
      heartOverlay.className = "double-click-heart";
      heartOverlay.innerHTML = "❤️";
      imageContainer.appendChild(heartOverlay);

      imageContainer.addEventListener("dblclick", () => {
        heartOverlay.classList.remove("animate");
        void heartOverlay.offsetWidth; // trigger reflow
        heartOverlay.classList.add("animate");

        if (likeBtn && !likeBtn.classList.contains("liked")) {
          toggleLike(likeBtn);
        }
      });
    }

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
    const card = btn.closest(".post-card");
    const countSpan = card ? card.querySelector(".post-likes-count .like-count") : btn.querySelector(".like-count");

    try {
      if (isLiked) {
        btn.classList.remove("liked");
        likesCount = Math.max(0, likesCount - 1);
        if (countSpan) countSpan.textContent = likesCount;
        btn.dataset.likes = likesCount;
        await api.request(`/api/posts/${postId}/unlike`, { method: "POST" });
      } else {
        btn.classList.add("liked");
        likesCount += 1;
        if (countSpan) countSpan.textContent = likesCount;
        btn.dataset.likes = likesCount;
        await api.request(`/api/posts/${postId}/like`, { method: "POST" });
      }
      loadTrendingPosts();
    } catch (err) {
      console.error(err);
      if (isLiked) {
        btn.classList.add("liked");
        if (countSpan) countSpan.textContent = likesCount + 1;
      } else {
        btn.classList.remove("liked");
        if (countSpan) countSpan.textContent = Math.max(0, likesCount - 1);
      }
      showToast(err.message || "Failed to process like", "error");
    }
  }

  // Bookmark Toggle
  async function toggleBookmark(btn) {
    const postId = btn.dataset.postId;
    const isBookmarked = btn.classList.contains("bookmarked");
    const svgPath = btn.querySelector("svg path");
    try {
      if (isBookmarked) {
        await api.unsavePost(postId);
        btn.classList.remove("bookmarked");
        if (svgPath) svgPath.parentElement.style.fill = "none";
        showToast("Post removed from bookmarks", "success");
        if (activeFeedType === "saved") {
          const card = btn.closest(".post-card");
          if (card) {
            card.remove();
            if (postsContainer.children.length === 0) {
              postsContainer.innerHTML = `<div class="empty-state"><span class="empty-state-icon">🔖</span><h3>No Saved Posts</h3><p>Bookmark posts to view them here.</p></div>`;
            }
          }
        }
      } else {
        await api.savePost(postId);
        btn.classList.add("bookmarked");
        if (svgPath) svgPath.parentElement.style.fill = "currentColor";
        showToast("Post saved to bookmarks", "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to save bookmark", "error");
    }
  }

  // Toggle Comments Drawer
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
        commentsList.innerHTML = `<p class="alert alert-danger" style="padding: 0.5rem; font-size: 0.8rem;">Failed to load comments</p>`;
      }
    } else {
      commentsSec.classList.add("hidden");
    }
  }

  // Comment HTML renderer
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
        <div class="comment-options" style="display: flex; gap: 0.25rem; align-items: center;">
          <button class="action-btn comment-action-btn" onclick="openEditComment(${comment.id}, '${escapeHTML(comment.content)}')" title="Edit Comment" style="width: 28px; height: 28px; border-radius: 50%;">
            <svg class="icon" viewBox="0 0 24 24" style="width: 14px; height: 14px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button class="action-btn comment-action-btn danger" onclick="handleDeleteComment(${comment.id}, ${comment.post_id})" title="Delete Comment" style="width: 28px; height: 28px; border-radius: 50%; color: var(--color-danger);">
            <svg class="icon" viewBox="0 0 24 24" style="width: 14px; height: 14px;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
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

  // Submit Inline Comment
  async function submitInlineComment(postId, inputEl) {
    const content = inputEl.value.trim();
    if (!content) return;

    inputEl.setAttribute("disabled", "true");
    const form = inputEl.closest("form");
    const btn = form ? form.querySelector("button") : null;
    if (btn) btn.setAttribute("disabled", "true");

    try {
      const comment = await api.request(`/api/posts/${postId}/comments`, {
        method: "POST",
        body: { content },
      });

      inputEl.value = "";
      const commentsList = document.getElementById(`comments-list-${postId}`);
      const commentsSec = document.getElementById(`comments-section-${postId}`);
      
      if (commentsSec) {
        if (commentsSec.classList.contains("hidden")) {
          commentsSec.classList.remove("hidden");
          commentsList.innerHTML = "";
        }
        const emptyText = commentsList.querySelector(".empty-state");
        if (emptyText) emptyText.remove();
        commentsList.appendChild(createCommentHTML(comment));
      }
      
      showToast("Comment added", "success");

      const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
      if (card) {
        const countSpan = card.querySelector(".comment-toggle-btn .comment-count");
        if (countSpan) countSpan.textContent = parseInt(countSpan.textContent) + 1;
        const previewCountSpan = card.querySelector(`#comments-preview-${postId} .comment-count`);
        if (previewCountSpan) previewCountSpan.textContent = parseInt(previewCountSpan.textContent) + 1;
      }
      
      loadTrendingPosts();
    } catch (err) {
      showToast(err.message || "Failed to post comment", "error");
    } finally {
      inputEl.removeAttribute("disabled");
      if (btn) btn.removeAttribute("disabled");
      inputEl.focus();
    }
  }

  // Comment Edit & Delete callbacks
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
            const previewCountSpan = postCard.querySelector(`#comments-preview-${postId} .comment-count`);
            if (previewCountSpan) {
              previewCountSpan.textContent = Math.max(0, parseInt(previewCountSpan.textContent) - 1);
            }
          }
        }
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to delete comment", "error");
      }
    }
  };

  // Feed Loader (All Posts)
  async function loadFeed() {
    renderSkeletons();
    const filterPostId = urlParams.get("postId");

    try {
      const posts = await api.request("/api/posts");
      postsContainer.innerHTML = "";

      if (posts.length === 0) {
        postsContainer.innerHTML = `
          <div class="empty-state">
            <span class="empty-state-icon">✍️</span>
            <h3>Your Feed is Empty</h3>
            <p>Write your first post or follow suggested users on the right to see updates!</p>
          </div>
        `;
        return;
      }

      let renderList = [...posts];
      
      if (filterPostId) {
        const idNum = parseInt(filterPostId);
        const index = renderList.findIndex(p => p.id === idNum);
        if (index > -1) {
          const match = renderList.splice(index, 1)[0];
          renderList.unshift(match);
        }
      }

      renderList.forEach(post => {
        postsContainer.appendChild(createPostCardHTML(post));
      });

      if (filterPostId) {
        const targetCard = document.querySelector(`.post-card[data-post-id="${filterPostId}"]`);
        if (targetCard) {
          setTimeout(() => {
            targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
            showToast("Showing highlighted post", "success");
          }, 300);
        }
      }
    } catch (err) {
      postsContainer.innerHTML = `
        <div class="alert alert-danger">
          Error loading posts: ${err.message || "Could not connect to server"}
        </div>
      `;
    }
  }

  // Bookmarks View Loader
  async function loadSavedFeed() {
    activeFeedType = "saved";
    closeChatPolling();
    
    // Hide stories
    const storiesContainer = document.getElementById("stories-container");
    if (storiesContainer) storiesContainer.classList.add("hidden");
    
    chatFeedContainer.classList.add("hidden");
    postsContainer.classList.remove("hidden");
    postsContainer.className = "posts-container";

    setActiveNav("nav-saved");

    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = "Saved Posts";

    renderSkeletons();

    try {
      const posts = await api.getSavedPosts();
      postsContainer.innerHTML = "";

      if (posts.length === 0) {
        postsContainer.innerHTML = `
          <div class="empty-state">
            <span class="empty-state-icon">🔖</span>
            <h3>No Saved Posts</h3>
            <p>Bookmark posts to view them here later.</p>
          </div>
        `;
      } else {
        posts.forEach(post => {
          postsContainer.appendChild(createPostCardHTML(post));
        });
      }
    } catch (err) {
      postsContainer.innerHTML = `<div class="alert alert-danger">Error loading bookmarks: ${err.message}</div>`;
    }
  }

  // Restore Home Feed View
  function restoreHomeFeed() {
    activeFeedType = "home";
    closeChatPolling();
    
    postsContainer.className = "posts-container";
    
    const storiesContainer = document.getElementById("stories-container");
    if (storiesContainer) storiesContainer.classList.remove("hidden");
    
    chatFeedContainer.classList.add("hidden");
    postsContainer.classList.remove("hidden");
    
    setActiveNav("nav-home");

    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = "Home Feed";
    loadFeed();
    loadStories();
  }

  // Explore View Loader
  async function loadExploreFeed() {
    activeFeedType = "explore";
    closeChatPolling();

    // Hide stories
    const storiesContainer = document.getElementById("stories-container");
    if (storiesContainer) storiesContainer.classList.add("hidden");
    
    chatFeedContainer.classList.add("hidden");
    postsContainer.classList.remove("hidden");
    postsContainer.className = "explore-grid";

    setActiveNav("nav-explore");

    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = "Explore";

    postsContainer.innerHTML = `<div class="spinner"></div>`;

    try {
      const posts = await api.request("/api/posts");
      postsContainer.innerHTML = "";

      if (posts.length === 0) {
        postsContainer.innerHTML = `
          <div class="empty-state">
            <h3>No explore posts yet</h3>
          </div>
        `;
        return;
      }

      posts.forEach(post => {
        const item = document.createElement("div");
        item.className = "explore-item";
        item.addEventListener("click", () => {
          window.location.href = `/index.html?postId=${post.id}`;
        });

        const cardContentHTML = post.image_url && post.image_url.trim()
          ? `<img src="${post.image_url.trim()}" alt="Explore Post">`
          : `<div class="explore-text-card">
               <p class="explore-text-preview">${escapeHTML(post.content.length > 80 ? post.content.substring(0, 80) + "..." : post.content)}</p>
               <span style="font-size: 0.72rem; opacity: 0.82;">@${post.username}</span>
             </div>`;

        item.innerHTML = `
          ${cardContentHTML}
          <div class="explore-item-overlay">
            <span class="overlay-stat-item">❤️ ${post.likes_count || 0}</span>
            <span class="overlay-stat-item">💬 ${post.comments_count || 0}</span>
          </div>
        `;
        postsContainer.appendChild(item);
      });
    } catch (err) {
      postsContainer.innerHTML = `<div class="alert alert-danger">Error loading Explore: ${err.message}</div>`;
    }
  }

  // Active Nav HIGHLIGHT Manager
  function setActiveNav(activeId) {
    const navIds = ["nav-home", "nav-search", "nav-explore", "nav-saved", "nav-chat"];
    navIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (id === activeId) el.classList.add("active");
        else el.classList.remove("active");
      }
    });

    const mobileHome = document.getElementById("mobile-home-btn");
    const mobileSaved = document.getElementById("mobile-saved-btn");
    const mobileChat = document.getElementById("mobile-chat-btn");

    if (mobileHome) mobileHome.classList.toggle("active", activeId === "nav-home");
    if (mobileSaved) mobileSaved.classList.toggle("active", activeId === "nav-saved");
    if (mobileChat) mobileChat.classList.toggle("active", activeId === "nav-chat");
  }

  if (navHome) navHome.addEventListener("click", (e) => { e.preventDefault(); restoreHomeFeed(); });
  if (navSaved) navSaved.addEventListener("click", (e) => { e.preventDefault(); loadSavedFeed(); });
  if (mobileHomeBtn) mobileHomeBtn.addEventListener("click", (e) => { e.preventDefault(); restoreHomeFeed(); });
  if (mobileSavedBtn) mobileSavedBtn.addEventListener("click", (e) => { e.preventDefault(); loadSavedFeed(); });

  // 9. Search system
  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        const q = searchInput.value.trim();
        if (q) {
          performSearch(q);
        } else {
          restoreHomeFeed();
        }
      }
    });
  }

  async function performSearch(query) {
    searchQuery = query;
    activeFeedType = "search";
    closeChatPolling();
    
    const createPostCard = document.querySelector(".create-post-card");
    if (createPostCard) createPostCard.classList.add("hidden");
    chatFeedContainer.classList.add("hidden");
    postsContainer.classList.remove("hidden");

    if (navHome) navHome.classList.remove("active");
    if (navSaved) navSaved.classList.remove("active");
    if (navChat) navChat.classList.remove("active");
    if (mobileHomeBtn) mobileHomeBtn.classList.remove("active");
    if (mobileSavedBtn) mobileSavedBtn.classList.remove("active");
    if (mobileChatBtn) mobileChatBtn.classList.remove("active");

    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) {
      feedTitle.innerHTML = `Search Results for "${escapeHTML(query)}" <button class="btn btn-secondary btn-sm" id="clear-search-btn" style="margin-left: 1rem; border-radius: 20px;">Clear</button>`;
      document.getElementById("clear-search-btn").addEventListener("click", () => {
        searchInput.value = "";
        restoreHomeFeed();
      });
    }

    renderSkeletons();

    try {
      const results = await api.search(query);
      postsContainer.innerHTML = "";

      // People Results
      if (results.users && results.users.length > 0) {
        const usersHeader = document.createElement("div");
        usersHeader.className = "feed-header";
        usersHeader.style.marginTop = "0";
        usersHeader.innerHTML = `<h3 style="font-size: 1.1rem; font-weight: 600;">People</h3>`;
        postsContainer.appendChild(usersHeader);

        const usersGrid = document.createElement("div");
        usersGrid.className = "suggestions-list";
        usersGrid.style.display = "grid";
        usersGrid.style.gridTemplateColumns = "repeat(auto-fill, minmax(220px, 1fr))";
        usersGrid.style.gap = "1rem";
        usersGrid.style.marginBottom = "2rem";

        results.users.forEach(user => {
          const userCard = document.createElement("div");
          userCard.className = "card";
          userCard.style.padding = "1rem";
          userCard.style.display = "flex";
          userCard.style.alignItems = "center";
          userCard.style.justifyContent = "space-between";
          userCard.style.gap = "0.75rem";

          const avatarText = user.avatar && user.avatar.startsWith("http")
            ? `<img src="${user.avatar}" alt="${user.username}">`
            : user.username.charAt(0).toUpperCase();

          userCard.innerHTML = `
            <div class="suggested-user-info" style="min-width:0;">
              <a href="/profile.html?id=${user.id}">
                <div class="avatar-circle sm">${avatarText}</div>
              </a>
              <div class="suggested-user-details" style="min-width:0;">
                <a href="/profile.html?id=${user.id}" class="suggested-name">${escapeHTML(user.display_name || user.username)}</a>
                <span class="suggested-handle" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">@${user.username}</span>
              </div>
            </div>
            <a href="/profile.html?id=${user.id}" class="btn btn-secondary btn-sm" style="border-radius: 20px; font-size:0.75rem; padding:0.3rem 0.7rem;">View</a>
          `;
          usersGrid.appendChild(userCard);
        });
        postsContainer.appendChild(usersGrid);
      }

      // Posts Header
      const postsHeader = document.createElement("div");
      postsHeader.className = "feed-header";
      postsHeader.innerHTML = `<h3 style="font-size: 1.1rem; font-weight: 600;">Posts</h3>`;
      postsContainer.appendChild(postsHeader);

      if (!results.posts || results.posts.length === 0) {
        if (!results.users || results.users.length === 0) {
          postsContainer.innerHTML = `
            <div class="empty-state">
              <span class="empty-state-icon">🔍</span>
              <h3>No results found</h3>
              <p>We couldn't find matches for "${escapeHTML(query)}".</p>
            </div>
          `;
        } else {
          const emptyPosts = document.createElement("div");
          emptyPosts.className = "empty-state";
          emptyPosts.style.padding = "1.5rem";
          emptyPosts.innerHTML = `
            <span class="empty-state-icon">📝</span>
            <h3>No matching posts</h3>
            <p>Try searching for keywords like 'Aura', 'SQLite', or 'Vanilla'.</p>
          `;
          postsContainer.appendChild(emptyPosts);
        }
      } else {
        results.posts.forEach(post => {
          postsContainer.appendChild(createPostCardHTML(post));
        });
      }
    } catch (err) {
      postsContainer.innerHTML = `<div class="alert alert-danger">Search error: ${err.message}</div>`;
    }
  }

  // 10. Post Options & Modal operations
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
        if (card) {
          card.remove();
          if (postsContainer.children.length === 0) {
            postsContainer.innerHTML = `<div class="empty-state"><span class="empty-state-icon">✍️</span><h3>Your Feed is Empty</h3></div>`;
          }
        }
        loadTrendingPosts();
      } catch (err) {
        showToast(err.message || "Failed to delete post", "error");
      }
    }
  };

  // 11. Report Modal Submit Management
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
        showToast("Please enter a reason for reporting", "error");
        return;
      }

      try {
        await api.fileReport(userId || null, postId || null, reason);
        document.getElementById("report-modal").classList.add("hidden");
        showToast("Report submitted successfully for moderation review", "success");
      } catch (err) {
        showToast(err.message || "Failed to file report", "error");
      }
    });
  }

  // 12. Chat Messaging System Logic [NEW]
  function renderChatLayoutHTML() {
    return `
      <div class="chat-layout">
        <div class="chat-sidebar">
          <div class="chat-sidebar-header">Conversations</div>
          <div class="conversations-list" id="conversations-list-pane">
            <div style="padding:2rem; text-align:center; color:var(--color-text-muted); font-size:0.85rem;">Loading inbox...</div>
          </div>
        </div>
        <div class="chat-main-window" id="chat-main-window-pane">
          <div style="flex-grow:1; display:flex; flex-direction:column; align-items:center; justify-content:center; color:var(--color-text-muted); padding:2rem; text-align:center;">
            <div style="margin-bottom: 1.25rem; color: var(--color-text-muted); opacity: 0.8;">
              <svg class="icon" viewBox="0 0 24 24" style="width: 50px; height: 50px; stroke-width: 1.5;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            </div>
            <h3>Private Messages</h3>
            <p style="font-size:0.85rem; max-width: 260px; margin-top: 0.35rem;">Send private photos and messages to a friend or follower.</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderActiveChatWindowHTML(otherUser) {
    const avatar = otherUser.avatar && otherUser.avatar.startsWith("http")
      ? `<img src="${otherUser.avatar}" alt="${otherUser.username}">`
      : (otherUser.avatar && otherUser.avatar.startsWith("/")
          ? `<img src="${otherUser.avatar}" alt="${otherUser.username}">`
          : otherUser.username.charAt(0).toUpperCase());

    return `
      <div class="chat-main-header" style="display: flex; align-items: center; gap: 0.5rem; padding: 0.85rem 1.25rem; border-bottom: 1px solid var(--color-border);">
        <button class="icon-btn mobile-chat-back-btn" onclick="closeChatWindowMobile()" title="Back" style="margin-right: 0.25rem; display: none; width: 32px; height: 32px;">
          <svg class="icon" viewBox="0 0 24 24" style="width: 20px; height: 20px;"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
        <div class="avatar-circle sm">${avatar}</div>
        <div style="display:flex; flex-direction:column; min-width: 0;">
          <span class="chat-main-username" style="font-weight:700; font-size:0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHTML(otherUser.display_name || otherUser.username)}</span>
          <span style="font-size:0.75rem; color:var(--color-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">@${otherUser.username}</span>
        </div>
      </div>
      <div class="chat-messages-pane" id="chat-messages-log">
        <!-- Loaded dynamically -->
      </div>
      <div class="chat-input-area" style="display: flex; align-items: center; gap: 0.75rem; border-top: 1px solid var(--color-border); padding: 0.85rem 1.25rem;">
        <input type="text" id="chat-message-input" class="chat-input-box" placeholder="Type a message..." style="flex-grow: 1;">
        <button id="send-chat-message-btn" class="icon-btn primary-btn" title="Send" style="width: 40px; height: 40px; border-radius: 50%; padding: 0; display: inline-flex; align-items: center; justify-content: center;">
          <svg class="icon" viewBox="0 0 24 24" style="stroke: #ffffff; width: 18px; height: 18px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      </div>
    `;
  }

  async function loadChatFeed() {
    activeFeedType = "chat";
    
    // Hide other views
    const createPostCard = document.querySelector(".create-post-card");
    if (createPostCard) createPostCard.classList.add("hidden");
    postsContainer.classList.add("hidden");
    chatFeedContainer.classList.remove("hidden");

    // Toggle nav active tabs
    if (navHome) navHome.classList.remove("active");
    if (navSaved) navSaved.classList.remove("active");
    if (navChat) navChat.classList.add("active");
    if (mobileHomeBtn) mobileHomeBtn.classList.remove("active");
    if (mobileSavedBtn) mobileSavedBtn.classList.remove("active");
    if (mobileChatBtn) mobileChatBtn.classList.add("active");

    const feedTitle = document.getElementById("feed-title");
    if (feedTitle) feedTitle.textContent = "Direct Messages";

    chatFeedContainer.innerHTML = renderChatLayoutHTML();

    await refreshConversationsList();
    
    if (activeChatUserId) {
      await openDirectConversation(activeChatUserId);
    }
  }

  async function refreshConversationsList() {
    const listPane = document.getElementById("conversations-list-pane");
    if (!listPane) return;

    try {
      const convs = await api.getConversations();
      
      // If our url parameter target is not in conversation list, load user profile details and prepend
      if (activeChatUserId && !convs.some(c => c.user_id === activeChatUserId)) {
        try {
          const targetedUser = await api.request(`/api/users/${activeChatUserId}`);
          convs.unshift({
            user_id: targetedUser.id,
            username: targetedUser.username,
            display_name: targetedUser.display_name,
            avatar: targetedUser.avatar,
            last_message: "Start a new conversation...",
            last_message_time: new Date(),
            unread_count: 0
          });
        } catch (e) {
          console.error("Failed to fetch targeted chat user details:", e);
        }
      }

      if (convs.length === 0) {
        listPane.innerHTML = `<p style="padding:2rem; text-align:center; color:var(--color-text-muted); font-size:0.82rem; font-style:italic;">No active conversations.</p>`;
        return;
      }

      listPane.innerHTML = "";
      convs.forEach(c => {
        const item = document.createElement("div");
        item.className = `conversation-item ${activeChatUserId === c.user_id ? "active" : ""}`;
        
        const avatar = c.avatar && c.avatar.startsWith("http")
          ? `<img src="${c.avatar}" alt="${c.username}">`
          : c.username.charAt(0).toUpperCase();

        const badgeHTML = c.unread_count > 0 
          ? `<span class="conversation-unread-badge">${c.unread_count}</span>`
          : "";

        const formattedTime = c.last_message_time ? new Date(c.last_message_time).toLocaleDateString(undefined, {
          month: "short", day: "numeric"
        }) : "";

        item.innerHTML = `
          <div class="avatar-circle sm">${avatar}</div>
          <div class="conversation-info">
            <div class="conversation-header-row">
              <span class="conversation-name">${escapeHTML(c.display_name || c.username)}</span>
              <span class="conversation-time">${formattedTime}</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; min-width:0;">
              <span class="conversation-last-msg">${escapeHTML(c.last_message)}</span>
              ${badgeHTML}
            </div>
          </div>
        `;

        item.addEventListener("click", () => {
          openDirectConversation(c.user_id);
        });

        listPane.appendChild(item);
      });
    } catch (err) {
      console.error(err);
      listPane.innerHTML = `<p style="padding:1rem; color:var(--color-danger); font-size:0.8rem;">Failed to load conversations list.</p>`;
    }
  }

  window.closeChatWindowMobile = () => {
    const chatLayout = document.querySelector(".chat-layout");
    if (chatLayout) chatLayout.classList.remove("show-chat");
  };

  async function openDirectConversation(userId) {
    activeChatUserId = userId;
    
    // Mark active on mobile responsive chat
    const chatLayout = document.querySelector(".chat-layout");
    if (chatLayout) chatLayout.classList.add("show-chat");
    
    // Mark active in sidebar list
    document.querySelectorAll(".conversation-item").forEach(item => item.classList.remove("active"));
    const listPane = document.getElementById("conversations-list-pane");
    if (listPane) {
      // Refresh list to clear local unread counts
      await refreshConversationsList();
    }

    const mainPane = document.getElementById("chat-main-window-pane");
    if (!mainPane) return;

    mainPane.innerHTML = `<div style="margin:auto;"><div class="spinner"></div><p style="text-align:center; color:var(--color-text-muted);">Opening secure chat channel...</p></div>`;

    try {
      const otherUser = await api.request(`/api/users/${userId}`);
      mainPane.innerHTML = renderActiveChatWindowHTML(otherUser);
      
      const msgInput = document.getElementById("chat-message-input");
      const sendBtn = document.getElementById("send-chat-message-btn");

      sendBtn.addEventListener("click", () => sendDirectMessage(msgInput));
      msgInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") sendDirectMessage(msgInput);
      });

      await refreshChatMessages(true);
      
      // Start message poller
      startChatPolling();
      // Sync global header unread badge counts
      syncGlobalChatBadge();
    } catch (err) {
      mainPane.innerHTML = `<div class="alert alert-danger" style="margin:2rem;">Failed to open chat: ${err.message}</div>`;
    }
  }

  async function refreshChatMessages(scroll = false) {
    if (!activeChatUserId) return;
    const log = document.getElementById("chat-messages-log");
    if (!log) return;

    try {
      const messages = await api.getChatMessages(activeChatUserId);
      
      const isNearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 50;

      log.innerHTML = messages.length === 0 
        ? `<div style="margin:auto; padding:2rem; text-align:center; color:var(--color-text-muted); font-size:0.85rem; font-style:italic;">No messages yet. Say hello! 👋</div>`
        : messages.map(m => {
            const isOutgoing = m.sender_id === currentUser.id;
            const bubbleClass = isOutgoing ? "outgoing" : "incoming";
            const formattedTime = new Date(m.created_at).toLocaleTimeString(undefined, {
              hour: "2-digit", minute: "2-digit"
            });
            return `
              <div class="chat-message-bubble ${bubbleClass}">
                <div>${escapeHTML(m.message)}</div>
                <span class="chat-message-time">${formattedTime}</span>
              </div>
            `;
          }).join("");

      if (scroll || isNearBottom) {
        log.scrollTop = log.scrollHeight;
      }
    } catch (err) {
      console.error("Polling message failure:", err);
    }
  }

  async function sendDirectMessage(inputEl) {
    const text = inputEl.value.trim();
    if (!text || !activeChatUserId) return;

    inputEl.setAttribute("disabled", "true");
    try {
      const newMsg = await api.sendChatMessage(activeChatUserId, text);
      inputEl.value = "";
      
      const log = document.getElementById("chat-messages-log");
      if (log) {
        // Remove empty state if present
        if (log.innerHTML.includes("Say hello!")) log.innerHTML = "";
        
        const trTime = new Date(newMsg.created_at).toLocaleTimeString(undefined, {
          hour: "2-digit", minute: "2-digit"
        });
        
        log.innerHTML += `
          <div class="chat-message-bubble outgoing">
            <div>${escapeHTML(newMsg.message)}</div>
            <span class="chat-message-time">${trTime}</span>
          </div>
        `;
        log.scrollTop = log.scrollHeight;
      }
      
      // Update conversations sidebar last message
      refreshConversationsList();
    } catch (err) {
      showToast(err.message || "Failed to send message", "error");
    } finally {
      inputEl.removeAttribute("disabled");
      inputEl.focus();
    }
  }

  function startChatPolling() {
    if (chatPollInterval) clearInterval(chatPollInterval);
    chatPollInterval = setInterval(async () => {
      if (activeFeedType === "chat" && activeChatUserId) {
        await refreshChatMessages(false);
      }
    }, 4000);
  }

  function closeChatPolling() {
    if (chatPollInterval) {
      clearInterval(chatPollInterval);
      chatPollInterval = null;
    }
  }

  // Global Chat Badge Updater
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

  if (navChat) navChat.addEventListener("click", (e) => { e.preventDefault(); loadChatFeed(); });
  if (mobileChatBtn) mobileChatBtn.addEventListener("click", (e) => { e.preventDefault(); loadChatFeed(); });

  // 13. Load Who to Follow Suggestions
  async function loadSuggestions() {
    try {
      const suggestions = await api.request("/api/users/suggestions");
      suggestionsContainer.innerHTML = "";

      if (suggestions.length === 0) {
        suggestionsContainer.innerHTML = `<p class="empty-state" style="padding:1rem; font-size:0.85rem;">No new suggestions.</p>`;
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
        if (activeFeedType === "home") loadFeed();
        loadSuggestions();
      }, 500);
    } catch (err) {
      showToast(err.message || "Failed to follow user", "error");
      btn.removeAttribute("disabled");
    }
  }

  // 14. Trending Posts Section Loader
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

  // Create Post Modal Controllers
  const createModal = document.getElementById("create-post-modal");
  const openCreateBtn = document.getElementById("nav-create-btn");
  const mobileCreateBtn = document.getElementById("mobile-create-btn");
  const closeCreateBtn = document.getElementById("close-create-modal-btn");
  const createSubmitBtn = document.getElementById("create-modal-submit-btn");
  const createCaption = document.getElementById("create-modal-caption");
  const createUrlInput = document.getElementById("create-modal-url");
  const createFileInput = document.getElementById("create-modal-file-input");
  const createPreview = document.getElementById("create-modal-preview");
  const createRemovePreview = document.getElementById("create-modal-remove-preview");
  const selectPhotoTitle = document.getElementById("select-photo-title");
  const selectPhotoDesc = document.getElementById("select-photo-desc");
  const uploaderUi = document.getElementById("create-modal-uploader-ui");
  
  let modalUploadedImageUrl = "";

  function openCreateModal() {
    if (createModal) {
      createModal.classList.remove("hidden");
      resetCreateModalState();
    }
  }

  function closeCreateModal() {
    if (createModal) {
      createModal.classList.add("hidden");
    }
  }

  function resetCreateModalState() {
    if (createCaption) createCaption.value = "";
    if (createUrlInput) createUrlInput.value = "";
    if (createFileInput) createFileInput.value = "";
    modalUploadedImageUrl = "";
    if (createPreview) {
      createPreview.src = "";
      createPreview.classList.add("hidden");
    }
    if (createRemovePreview) createRemovePreview.classList.add("hidden");
    if (selectPhotoTitle) selectPhotoTitle.classList.remove("hidden");
    if (selectPhotoDesc) selectPhotoDesc.classList.remove("hidden");
    if (uploaderUi) uploaderUi.classList.remove("hidden");
  }

  const createCancelBtn = document.getElementById("create-modal-cancel-btn");

  if (openCreateBtn) openCreateBtn.addEventListener("click", (e) => { e.preventDefault(); openCreateModal(); });
  if (mobileCreateBtn) mobileCreateBtn.addEventListener("click", (e) => { e.preventDefault(); openCreateModal(); });
  if (closeCreateBtn) closeCreateBtn.addEventListener("click", closeCreateModal);
  if (createCancelBtn) createCancelBtn.addEventListener("click", (e) => { e.preventDefault(); closeCreateModal(); });

  // Close on clicking outside the modal card (on the backdrop overlay)
  if (createModal) {
    createModal.addEventListener("click", (e) => {
      if (e.target === createModal) {
        closeCreateModal();
      }
    });
  }

  // Close on Escape key press
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (createModal && !createModal.classList.contains("hidden")) {
        closeCreateModal();
      }
    }
  });

  // File Input Handler
  if (createFileInput) {
    createFileInput.addEventListener("change", async () => {
      const file = createFileInput.files[0];
      if (!file) return;

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        showToast("Only JPG, JPEG, PNG, and WEBP formats are allowed.", "error");
        createFileInput.value = "";
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        showToast("Maximum file size allowed is 2MB.", "error");
        createFileInput.value = "";
        return;
      }

      const formData = new FormData();
      formData.append("image", file);

      try {
        showToast("Uploading photo...", "success");
        const result = await api.uploadImage(formData);
        modalUploadedImageUrl = result.filePath;
        
        if (createPreview) {
          createPreview.src = result.filePath;
          createPreview.classList.remove("hidden");
        }
        if (createRemovePreview) createRemovePreview.classList.remove("hidden");
        if (selectPhotoTitle) selectPhotoTitle.classList.add("hidden");
        if (selectPhotoDesc) selectPhotoDesc.classList.add("hidden");
        if (uploaderUi) uploaderUi.classList.add("hidden");

        showToast("Photo uploaded successfully!", "success");
      } catch (err) {
        showToast(err.message || "Upload failed", "error");
        createFileInput.value = "";
      }
    });
  }

  // URL Input Handler
  if (createUrlInput) {
    createUrlInput.addEventListener("input", () => {
      const url = createUrlInput.value.trim();
      if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/")) {
        modalUploadedImageUrl = url;
        if (createPreview) {
          createPreview.src = url;
          createPreview.classList.remove("hidden");
        }
        if (createRemovePreview) createRemovePreview.classList.remove("hidden");
        if (selectPhotoTitle) selectPhotoTitle.classList.add("hidden");
        if (selectPhotoDesc) selectPhotoDesc.classList.add("hidden");
        if (uploaderUi) uploaderUi.classList.add("hidden");
      }
    });
  }

  // Remove Preview Handler
  if (createRemovePreview) {
    createRemovePreview.addEventListener("click", () => {
      resetCreateModalState();
    });
  }

  // Submit Handler
  if (createSubmitBtn) {
    createSubmitBtn.addEventListener("click", async (e) => {
      if (e) e.preventDefault();

      const caption = createCaption ? createCaption.value.trim() : "";
      const image = modalUploadedImageUrl;

      if (!caption && !image) {
        showToast("Post content cannot be empty", "error");
        return;
      }

      createSubmitBtn.setAttribute("disabled", "true");
      try {
        const post = await api.request("/api/posts", {
          method: "POST",
          body: { content: caption, image_url: image },
        });

        showToast("Post created successfully", "success");
        closeCreateModal();
        resetCreateModalState();

        // Refresh feed if active
        if (activeFeedType === "home") {
          const postElement = createPostCardHTML(post);
          const firstPost = postsContainer.firstElementChild;
          if (firstPost && firstPost.classList && !firstPost.classList.contains("empty-state")) {
            postsContainer.insertBefore(postElement, firstPost);
          } else {
            postsContainer.innerHTML = "";
            postsContainer.appendChild(postElement);
          }
        } else if (activeFeedType === "explore") {
          loadExploreFeed();
        } else if (activeFeedType === "saved") {
          // Do not show the new post here unless it is bookmarked (do not navigate away)
        } else {
          restoreHomeFeed();
        }

        // If the logged-in user's profile grid is visible on the same page, refresh it
        const profileGrid = document.getElementById("profile-posts-grid");
        if (profileGrid && typeof loadActiveProfileTab === "function") {
          loadActiveProfileTab();
        }
      } catch (err) {
        showToast(err.message || "Failed to share post", "error");
      } finally {
        createSubmitBtn.removeAttribute("disabled");
      }
    });
  }

  // Focus Search Triggers
  const navSearch = document.getElementById("nav-search");
  const mobileSearchBtn = document.getElementById("mobile-search-btn");
  if (navSearch) {
    navSearch.addEventListener("click", (e) => {
      e.preventDefault();
      if (searchInput) {
        searchInput.focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }
  if (mobileSearchBtn) {
    mobileSearchBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (searchInput) {
        searchInput.focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  // Explore nav link
  const navExplore = document.getElementById("nav-explore");
  if (navExplore) {
    navExplore.addEventListener("click", (e) => {
      e.preventDefault();
      loadExploreFeed();
    });
  }

  // Initialize Modules
  initThemeToggle();
  initNotifications(currentUser);
  loadTrendingPosts();
  loadSuggestions();
  loadStories();
  syncGlobalChatBadge();
  setInterval(syncGlobalChatBadge, 15000); // Poll chat badge count periodically

  // Check URL parameters for loading redirects (Search, Bookmarks, Highlighted post, or Chat triggers)
  const searchParam = urlParams.get("search");
  const savedParam = urlParams.get("saved");
  const chatUserIdParam = urlParams.get("chatUserId");
  const chatParam = urlParams.get("chat");
  const exploreParam = urlParams.get("explore");
  const createParam = urlParams.get("create");

  if (searchParam) {
    if (searchInput) searchInput.value = searchParam;
    performSearch(searchParam);
  } else if (savedParam === "true") {
    loadSavedFeed();
  } else if (chatParam === "true" || chatUserIdParam) {
    if (chatUserIdParam) activeChatUserId = parseInt(chatUserIdParam);
    loadChatFeed();
  } else if (exploreParam === "true") {
    loadExploreFeed();
  } else if (createParam === "true") {
    loadFeed();
    openCreateModal();
  } else {
    loadFeed();
  }
});
