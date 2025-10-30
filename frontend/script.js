// frontend/script.js
const API_BASE_URL = 'https://vibechat-d8pu.onrender.com/api'; // <-- THIS LINE WAS CHANGED

// --- DOM Elements ---
const authSection = document.getElementById('auth-section');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const createPostSection = document.getElementById('create-post-section');
const createPostForm = document.getElementById('create-post-form');
const postsContainer = document.getElementById('posts-container');
const logoutBtn = document.getElementById('logout-btn');
const welcomeMessage = document.getElementById('welcome-message');
const currentUsernameSpan = document.getElementById('current-username');

// Auth error messages
const loginError = document.getElementById('login-error');
const registerError = document.getElementById('register-error');

// Profile Modal elements
const userProfileModal = document.getElementById('user-profile-modal');
const closeModalBtn = userProfileModal.querySelector('.close-button');
const modalProfilePicture = document.getElementById('modal-profile-picture');
const modalProfileUsername = document.getElementById('modal-profile-username');
const modalProfileBio = document.getElementById('modal-profile-bio');
const modalProfileFollowersCount = document.getElementById('modal-profile-followers-count');
const modalProfileFollowingCount = document.getElementById('modal-profile-following-count');
const modalProfilePostsCount = document.getElementById('modal-profile-posts-count');
const modalFollowBtn = document.getElementById('modal-follow-btn');
const modalProfilePostsContainer = document.getElementById('modal-profile-posts-container');
const modalProfilePostsHeading = document.getElementById('modal-profile-posts-heading');


let authToken = localStorage.getItem('authToken');
let currentUserId = localStorage.getItem('currentUserId');
let currentUsername = localStorage.getItem('currentUsername');

// --- Helper Functions ---

function showMessage(element, message, isError = true) {
    element.textContent = message;
    element.style.color = isError ? '#ED4956' : '#28a745';
    element.style.display = 'block';
    setTimeout(() => {
        element.style.display = 'none';
        element.textContent = '';
    }, 5000);
}

function updateUI() {
    if (authToken) {
        authSection.style.display = 'none';
        createPostSection.style.display = 'block';
        logoutBtn.style.display = 'inline-block';
        welcomeMessage.style.display = 'inline-block';
        currentUsernameSpan.textContent = currentUsername;
    } else {
        authSection.style.display = 'flex';
        createPostSection.style.display = 'none';
        logoutBtn.style.display = 'none';
        welcomeMessage.style.display = 'none';
    }
    fetchPosts(); // Always fetch posts when UI updates (e.g., after login/logout)
}

function getAuthHeaders() {
    return authToken ? {
        'Content-Type': 'application/json',
        'Authorization': `Token ${authToken}`
    } : {
        'Content-Type': 'application/json'
    };
}

function formatDateTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// --- API Calls ---

async function registerUser(username, email, password, password2) {
    try {
        const response = await fetch(`${API_BASE_URL}/register/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password, password2 })
        });
        const data = await response.json();

        if (response.ok) {
            showMessage(registerError, 'Registration successful! Please login.', false);
            registerForm.reset();
        } else {
            console.error('Registration error:', data);
            let errorMessage = 'Registration failed.';
            if (data.username) errorMessage += ` Username: ${data.username[0]}`;
            if (data.email) errorMessage += ` Email: ${data.email[0]}`;
            if (data.password) errorMessage += ` Password: ${data.password[0]}`;
            showMessage(registerError, errorMessage);
        }
    } catch (error) {
        console.error('Network error during registration:', error);
        showMessage(registerError, 'Network error. Please try again.');
    }
}

async function loginUser(username, password) {
    try {
        const response = await fetch(`${API_BASE_URL}/login/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();

        if (response.ok) {
            authToken = data.token;
            currentUserId = data.user_id;
            currentUsername = data.username;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUserId', currentUserId);
            localStorage.setItem('currentUsername', currentUsername);
            loginForm.reset();
            updateUI();
        } else {
            console.error('Login error:', data);
            showMessage(loginError, 'Invalid credentials. Please try again.');
        }
    } catch (error) {
        console.error('Network error during login:', error);
        showMessage(loginError, 'Network error. Please try again.');
    }
}

function logoutUser() {
    authToken = null;
    currentUserId = null;
    currentUsername = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUserId');
    localStorage.removeItem('currentUsername');
    updateUI();
    showMessage(loginError, 'Logged out successfully.', false);
}

async function fetchPosts() {
    postsContainer.innerHTML = '<p>Loading posts...</p>';
    try {
        const response = await fetch(`${API_BASE_URL}/posts/`, {
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const posts = await response.json();

        postsContainer.innerHTML = '';

        if (posts.length === 0) {
            postsContainer.innerHTML = '<p>No posts yet. Be the first to post!</p>';
            return;
        }

        posts.forEach(post => {
            const postElement = createPostElement(post);
            postsContainer.appendChild(postElement);
        });
    } catch (error) {
        console.error('Error fetching posts:', error);
        postsContainer.innerHTML = '<p class="error-message">Failed to load posts. Please try again.</p>';
    }
}

async function createPost(content, imageUrl) {
    try {
        const response = await fetch(`${API_BASE_URL}/posts/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ content, image: imageUrl || null })
        });
        const newPost = await response.json();

        if (response.ok) {
            createPostForm.reset();
            fetchPosts();
        } else {
            console.error('Error creating post:', newPost);
            alert('Failed to create post. Are you logged in?');
        }
    } catch (error) {
        console.error('Network error creating post:', error);
        alert('Network error. Failed to create post.');
    }
}

async function toggleLike(postId, likeBtn, likesInfoSpan) {
    if (!authToken) {
        alert('You must be logged in to like posts.');
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/posts/${postId}/like/`, {
            method: 'POST',
            headers: getAuthHeaders()
        });
        const data = await response.json();

        if (response.ok) {
            // Update UI immediately based on response
            let currentLikes = parseInt(likesInfoSpan.textContent.split(' ')[0]);

            if (data.liked) {
                likeBtn.classList.add('liked');
                likeBtn.innerHTML = '❤️'; // Liked icon
                likesInfoSpan.textContent = `${currentLikes + 1} likes`;
            } else {
                likeBtn.classList.remove('liked');
                likeBtn.innerHTML = '🤍'; // Unliked icon
                likesInfoSpan.textContent = `${currentLikes - 1} likes`;
            }
        } else {
            console.error('Error toggling like:', data);
            alert('Failed to toggle like.');
        }
    } catch (error) {
        console.error('Network error toggling like:', error);
        alert('Network error. Failed to toggle like.');
    }
}

async function addComment(postId, content, commentForm, commentsList) {
    if (!authToken) {
        alert('You must be logged in to comment.');
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/posts/${postId}/comments/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ content })
        });
        const newComment = await response.json();

        if (response.ok) {
            commentForm.reset();

            // Remove "No comments yet" if present
            const noCommentsP = commentsList.querySelector('.no-comments-message');
            if (noCommentsP) {
                commentsList.removeChild(noCommentsP);
            }
            commentsList.appendChild(createCommentElement(newComment));

            // Find and update comment count on the post element
            const postElement = commentForm.closest('.post');
            const commentsCountSpan = postElement.querySelector('.comments-count-info');
            if (commentsCountSpan) {
                let currentCommentCount = parseInt(commentsCountSpan.textContent.match(/\d+/)[0] || 0);
                commentsCountSpan.textContent = `View all ${currentCommentCount + 1} comments`;
            }
        } else {
            console.error('Error adding comment:', newComment);
            alert('Failed to add comment. Are you logged in?');
        }
    } catch (error) {
        console.error('Network error adding comment:', error);
        alert('Network error. Failed to add comment.');
    }
}

async function fetchUserProfile(profileId) {
    try {
        const profileResponse = await fetch(`${API_BASE_URL}/profiles/${profileId}/`, {
            headers: getAuthHeaders()
        });
        const profile = await profileResponse.json();

        if (profileResponse.ok) {
            modalProfileUsername.textContent = profile.user.username;
            modalProfileBio.textContent = profile.bio || 'No bio provided.';
            modalProfileFollowersCount.textContent = profile.followers_count;
            modalProfileFollowingCount.textContent = profile.following_count;
            modalProfilePostsCount.textContent = profile.posts_count;

            if (profile.profile_picture) {
                modalProfilePicture.src = profile.profile_picture;
                modalProfilePicture.style.display = 'block';
            } else {
                // You might want a placeholder image here
                modalProfilePicture.style.display = 'none'; 
            }

            // Handle follow/unfollow button
            if (currentUserId && parseInt(currentUserId) !== profile.user.id) {
                modalFollowBtn.style.display = 'block';
                if (profile.is_followed_by_user) {
                    modalFollowBtn.textContent = 'Unfollow';
                    modalFollowBtn.classList.add('unfollow');
                } else {
                    modalFollowBtn.textContent = 'Follow';
                    modalFollowBtn.classList.remove('unfollow');
                }
                // Remove old listener before adding new one
                modalFollowBtn.onclick = null; 
                modalFollowBtn.onclick = () => toggleFollow(profile.id, modalFollowBtn);
            } else {
                modalFollowBtn.style.display = 'none'; // Hide if viewing own profile or not logged in
            }

            // Fetch posts by this user
            const postsResponse = await fetch(`${API_BASE_URL}/profiles/${profileId}/posts/`, {
                headers: getAuthHeaders()
            });
            const posts = await postsResponse.json();

            modalProfilePostsContainer.innerHTML = ''; // Clear previous posts
            modalProfilePostsHeading.style.display = 'block';
            document.getElementById('modal-profile-username-posts').textContent = profile.user.username;

            if (posts.length === 0) {
                modalProfilePostsContainer.innerHTML = '<p style="text-align: center; padding: 20px 0; color: #8E8E8E;">No posts by this user yet.</p>';
            } else {
                posts.forEach(post => {
                    // Pass 'true' to hide comment form in modal posts
                    modalProfilePostsContainer.appendChild(createPostElement(post, true)); 
                });
            }
            userProfileModal.style.display = 'flex'; // Show modal after content is loaded
        } else {
            console.error('Error fetching profile:', profile);
            alert('Failed to load user profile.');
        }
    } catch (error) {
        console.error('Network error fetching profile:', error);
        alert('Network error. Failed to load user profile.');
    }
}

async function toggleFollow(profileId, followBtn) {
    if (!authToken) {
        alert('You must be logged in to follow users.');
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/profiles/${profileId}/follow/`, {
            method: 'POST',
            headers: getAuthHeaders()
        });
        const data = await response.json();

        if (response.ok) {
            const currentFollowers = parseInt(modalProfileFollowersCount.textContent);
            if (data.followed) {
                followBtn.classList.add('unfollow');
                followBtn.textContent = 'Unfollow';
                modalProfileFollowersCount.textContent = currentFollowers + 1;
            } else {
                followBtn.classList.remove('unfollow');
                followBtn.textContent = 'Follow';
                modalProfileFollowersCount.textContent = currentFollowers - 1;
            }
        } else {
            console.error('Error toggling follow:', data);
            alert('Failed to toggle follow status.');
        }
    } catch (error) {
        console.error('Network error toggling follow:', error);
        alert('Network error. Failed to toggle follow.');
    }
}


// --- UI Element Creation ---

function createCommentElement(comment) {
    const commentDiv = document.createElement('div');
    commentDiv.className = 'comment';
    commentDiv.innerHTML = `
        <div>
            <span class="comment-author" data-profile-id="${comment.author.profile}">${comment.author.username}</span>
            <span class="comment-date">${formatDateTime(comment.created_at)}</span>
        </div>
        <p class="comment-content">${comment.content}</p>
    `;
    // Add click listener to author name
    commentDiv.querySelector('.comment-author').onclick = (e) => {
        const profileId = e.target.dataset.profileId;
        if (profileId) {
            userProfileModal.style.display = 'none'; // Close current modal
            fetchUserProfile(profileId);
        }
    };
    return commentDiv;
}

// New parameter 'hideCommentForm'
function createPostElement(post, hideCommentForm = false) {
    const postDiv = document.createElement('div');
    postDiv.className = 'post';

    // Post Header
    const header = document.createElement('div');
    header.className = 'post-header';

    const authorSpan = document.createElement('span');
    authorSpan.className = 'post-author';
    authorSpan.textContent = post.author.username;
    authorSpan.dataset.profileId = post.author.profile; // Get profile ID from nested serializer
    authorSpan.onclick = (e) => fetchUserProfile(e.target.dataset.profileId);
    header.appendChild(authorSpan);

    const dateSpan = document.createElement('span');
    dateSpan.className = 'post-date';
    dateSpan.textContent = formatDateTime(post.created_at);
    header.appendChild(dateSpan);
    postDiv.appendChild(header);

    // Post Image
    if (post.image) {
        const img = document.createElement('img');
        img.src = post.image;
        img.alt = 'Post image';
        img.className = 'post-image';
        postDiv.appendChild(img);
    }

    // Post Content (Actions, Likes, Caption)
    const contentDiv = document.createElement('div');
    contentDiv.className = 'post-content';

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'post-actions';

    const likeBtn = document.createElement('button');
    likeBtn.className = `like-btn ${post.is_liked_by_user ? 'liked' : ''}`;
    likeBtn.innerHTML = post.is_liked_by_user ? '❤️' : '🤍'; // Use icons
    actionsDiv.appendChild(likeBtn);

    const commentToggleBtn = document.createElement('button');
    commentToggleBtn.className = 'comment-toggle-btn';
    commentToggleBtn.innerHTML = '💬'; // Comment icon
    actionsDiv.appendChild(commentToggleBtn);

    contentDiv.appendChild(actionsDiv);

    // Likes Info
    const likesInfo = document.createElement('span');
    likesInfo.className = 'likes-info';
    likesInfo.textContent = `${post.likes_count} likes`;
    contentDiv.appendChild(likesInfo);

    // Add click listener to like button
    likeBtn.onclick = () => toggleLike(post.id, likeBtn, likesInfo);

    // Post Caption/Text
    const contentP = document.createElement('p');
    contentP.className = 'post-content-text';
    contentP.innerHTML = `<strong class="post-author" data-profile-id="${post.author.profile}">${post.author.username}</strong> ${post.content}`;
    contentP.querySelector('.post-author').onclick = (e) => fetchUserProfile(e.target.dataset.profileId);
    contentDiv.appendChild(contentP);

    // Comments Count
    const commentsCountSpan = document.createElement('span');
    commentsCountSpan.className = 'comments-count-info';
    commentsCountSpan.textContent = `View all ${post.comments_count} comments`;
    contentDiv.appendChild(commentsCountSpan);

    postDiv.appendChild(contentDiv);

    // Comments Section (Toggled)
    const commentsSection = document.createElement('div');
    commentsSection.className = 'comments-section';
    commentsSection.style.display = 'none'; // Hidden by default
    postDiv.appendChild(commentsSection);

    const commentsList = document.createElement('div');
    commentsList.className = 'comments-list';
    commentsSection.appendChild(commentsList);

    if (post.comments && post.comments.length > 0) {
        post.comments.forEach(comment => {
            commentsList.appendChild(createCommentElement(comment));
        });
    } else {
        const noCommentsP = document.createElement('p');
        noCommentsP.className = 'no-comments-message';
        noCommentsP.textContent = 'No comments yet.';
        noCommentsP.style.fontSize = '0.9em';
        noCommentsP.style.color = '#8E8E8E';
        commentsList.appendChild(noCommentsP);
    }

    // Add Comment Form
    const addCommentForm = document.createElement('form');
    addCommentForm.className = 'add-comment-form';
    addCommentForm.innerHTML = `
        <input type="text" placeholder="Add a comment..." required>
        <button type="submit">Post</button>
    `;
    addCommentForm.onsubmit = (e) => {
        e.preventDefault();
        const content = addCommentForm.querySelector('input').value;
        if (content.trim()) {
            addComment(post.id, content, addCommentForm, commentsList);
        }
    };

    // Only add comment form if not hidden
    if (!hideCommentForm) {
        commentsSection.appendChild(addCommentForm);
    } else {
        // If hiding form, maybe show all comments by default
        commentsSection.style.display = 'block'; 
    }

    // Toggle comments visibility
    const toggleComments = () => {
        commentsSection.style.display = commentsSection.style.display === 'none' ? 'block' : 'none';
    };
    commentToggleBtn.onclick = toggleComments;
    commentsCountSpan.onclick = toggleComments;

    return postDiv;
}


// --- Event Listeners ---

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    await loginUser(username, password);
});

registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const password2 = document.getElementById('register-password2').value;
    await registerUser(username, email, password, password2);
});

logoutBtn.addEventListener('click', logoutUser);

createPostForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = document.getElementById('post-content').value;
    const imageUrl = document.getElementById('post-image-url').value;
    if (content.trim()) {
        await createPost(content, imageUrl);
    } else {
        alert('Post content cannot be empty!');
    }
});

// Close modal when close button is clicked
closeModalBtn.addEventListener('click', () => {
    userProfileModal.style.display = 'none';
});

// Close modal when clicking outside the modal content
window.addEventListener('click', (event) => {
    if (event.target === userProfileModal) {
        userProfileModal.style.display = 'none';
    }
});


// --- Initial Load ---
document.addEventListener('DOMContentLoaded', updateUI);