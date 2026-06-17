const api = {
  getToken() {
    return localStorage.getItem("token");
  },
  setToken(token) {
    localStorage.setItem("token", token);
  },
  setUser(user) {
    localStorage.setItem("user", JSON.stringify(user));
  },
  getUser() {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch (e) {
      return null;
    }
  },
  clear() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  },
  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      ...options.headers,
    };

    // Do NOT set application/json for FormData (multer uploads need correct boundaries)
    if (!(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers,
    };

    if (config.body && typeof config.body === "object" && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }

    const response = await fetch(endpoint, config);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong");
    }

    return data;
  },
  async checkAuth() {
    const token = this.getToken();
    if (!token) {
      this.redirectToLogin();
      return null;
    }
    try {
      const user = await this.request("/api/auth/me");
      this.setUser(user);
      return user;
    } catch (err) {
      console.error("Auth check failed:", err);
      this.clear();
      this.redirectToLogin();
      return null;
    }
  },
  redirectToLogin() {
    if (!window.location.pathname.endsWith("login.html") && !window.location.pathname.endsWith("register.html")) {
      window.location.href = "/login.html";
    }
  },

  // ==========================================
  // API WRAPPER METHODS
  // ==========================================
  async search(query) {
    return this.request(`/api/search?q=${encodeURIComponent(query)}`);
  },
  async savePost(postId) {
    return this.request(`/api/posts/${postId}/save`, { method: "POST" });
  },
  async unsavePost(postId) {
    return this.request(`/api/posts/${postId}/unsave`, { method: "POST" });
  },
  async getSavedPosts() {
    return this.request("/api/posts/saved");
  },
  async getTrendingPosts() {
    return this.request("/api/posts/trending");
  },
  async getNotifications() {
    return this.request("/api/notifications");
  },
  async markAllNotificationsAsRead() {
    return this.request("/api/notifications/read", { method: "POST" });
  },
  async markNotificationAsRead(id) {
    return this.request(`/api/notifications/${id}/read`, { method: "POST" });
  },
  async editPost(postId, content, imageUrl) {
    return this.request(`/api/posts/${postId}`, {
      method: "PUT",
      body: { content, image_url: imageUrl },
    });
  },
  async deletePost(postId) {
    return this.request(`/api/posts/${postId}`, { method: "DELETE" });
  },
  async editComment(commentId, content) {
    return this.request(`/api/comments/${commentId}`, {
      method: "PUT",
      body: { content },
    });
  },
  async deleteComment(commentId) {
    return this.request(`/api/comments/${commentId}`, { method: "DELETE" });
  },

  // ==========================================
  // PHASE 2 CHAT WRAPPERS
  // ==========================================
  async getConversations() {
    return this.request("/api/chat/conversations");
  },
  async getChatMessages(otherUserId) {
    return this.request(`/api/chat/messages/${otherUserId}`);
  },
  async sendChatMessage(receiverId, message) {
    return this.request("/api/chat/messages", {
      method: "POST",
      body: { receiverId, message },
    });
  },
  async getChatUnreadCount() {
    return this.request("/api/chat/unread-count");
  },

  // ==========================================
  // PHASE 2 BLOCK WRAPPERS
  // ==========================================
  async blockUser(userId) {
    return this.request(`/api/users/${userId}/block`, { method: "POST" });
  },
  async unblockUser(userId) {
    return this.request(`/api/users/${userId}/unblock`, { method: "POST" });
  },
  async getBlockedUsers() {
    return this.request("/api/users/blocked");
  },

  // ==========================================
  // PHASE 2 REPORT WRAPPERS
  // ==========================================
  async fileReport(reportedUserId, reportedPostId, reason) {
    return this.request("/api/reports", {
      method: "POST",
      body: { reportedUserId, reportedPostId, reason },
    });
  },

  // ==========================================
  // PHASE 2 UPLOAD WRAPPERS
  // ==========================================
  async uploadImage(formData) {
    return this.request("/api/upload", {
      method: "POST",
      body: formData, // formData must NOT have JSON headers, fetch will automatically set boundary headers
    });
  },

  // ==========================================
  // PHASE 2 ADMIN WRAPPERS
  // ==========================================
  async getAdminStats() {
    return this.request("/api/admin/stats");
  },
  async getAdminReports() {
    return this.request("/api/admin/reports");
  },
  async getAdminUsers() {
    return this.request("/api/admin/users");
  },
  async resolveReport(reportId) {
    return this.request(`/api/admin/reports/${reportId}/resolve`, { method: "POST" });
  },
  async toggleUserActive(userId) {
    return this.request(`/api/admin/users/${userId}/toggle-active`, { method: "POST" });
  },
  async adminDeletePost(postId) {
    return this.request(`/api/admin/posts/${postId}`, { method: "DELETE" });
  },
  async adminDeleteComment(commentId) {
    return this.request(`/api/admin/comments/${commentId}`, { method: "DELETE" });
  }
};
