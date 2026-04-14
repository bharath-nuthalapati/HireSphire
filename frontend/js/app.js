const API_URL = 'http://localhost:8000/api';

// --- Utility Functions ---
const showToast = (message, isError = false) => {
    const toastMessage = document.getElementById('toastMessage');
    const toastElement = document.getElementById('liveToast');
    
    toastMessage.textContent = message;
    
    if (isError) {
        toastElement.classList.replace('text-bg-primary', 'text-bg-danger');
    } else {
        toastElement.classList.replace('text-bg-danger', 'text-bg-primary');
    }
    
    const toast = new bootstrap.Toast(toastElement);
    toast.show();
};

const getHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
};

const apiCall = async (endpoint, options = {}) => {
    options.headers = getHeaders();
    try {
        const response = await fetch(`${API_URL}${endpoint}`, options);
        if (response.status === 401) {
            logout(); // Auto-logout on unauthorized
            throw new Error('Session expired. Please login again.');
        }
        const data = response.status !== 204 ? await response.json() : null;
        if (!response.ok) throw new Error(data.detail || JSON.stringify(data));
        return data;
    } catch (err) {
        showToast(err.message, true);
        throw err;
    }
};

const logout = () => {
    localStorage.removeItem('token');
    initApp();
};

const fetchCurrentUser = async () => {
    try {
        const user = await apiCall('/me/');
        localStorage.setItem('user', JSON.stringify(user));
        return user;
    } catch (e) {
        return null;
    }
};

// --- View Renderers ---

const renderNav = (user) => {
    const navItems = document.getElementById('navItems');
    if (!user) {
        navItems.innerHTML = `
            <li class="nav-item">
                <a class="nav-link text-white-50" href="#" onclick="renderAuth(false)">Login</a>
            </li>
            <li class="nav-item ms-3">
                <a class="btn premium-btn-outline" href="#" onclick="renderAuth(true)">Register</a>
            </li>
        `;
    } else {
        const dashboardAction = user.role === 'RECRUITER' 
            ? `<a class="btn premium-btn-outline me-3" href="#" data-bs-toggle="modal" data-bs-target="#jobModal"><i class="bi bi-plus-lg"></i> Post Job</a>` 
            : `<span class="badge bg-secondary me-3">${user.role}</span>`;

        navItems.innerHTML = `
            <li class="nav-item d-flex align-items-center">
                ${dashboardAction}
                <span class="text-white-50 me-4">Hello, <strong class="text-white">${user.username}</strong></span>
                <a class="nav-link text-danger" href="#" onclick="logout()"><i class="bi bi-box-arrow-right"></i> Logout</a>
            </li>
        `;
    }
};

const renderAuth = (isRegister = false) => {
    const container = document.getElementById('mainContainer');
    document.getElementById('brandLogo').onclick = () => renderAuth(false);
    
    container.innerHTML = `
        <div class="auth-container">
            <div class="text-center mb-4">
                <h1 class="hero-title text-gradient">${isRegister ? 'Join Us' : 'Welcome Back'}</h1>
                <p class="text-muted">${isRegister ? 'Create an account to start your journey.' : 'Login to elevate your career or find talent.'}</p>
            </div>
            <div class="auth-card">
                <form id="authForm">
                    <div class="mb-3">
                        <label class="form-label text-white-50">Username</label>
                        <input type="text" class="form-control premium-input" id="username" required>
                    </div>
                    ${isRegister ? `
                    <div class="mb-3">
                        <label class="form-label text-white-50">Email</label>
                        <input type="email" class="form-control premium-input" id="email" required>
                    </div>
                    <div class="mb-3">
                        <label class="form-label text-white-50">Role</label>
                        <select class="form-control premium-input" id="role">
                            <option value="CANDIDATE">Candidate</option>
                            <option value="RECRUITER">Recruiter</option>
                        </select>
                    </div>
                    ` : ''}
                    <div class="mb-4">
                        <label class="form-label text-white-50">Password</label>
                        <input type="password" class="form-control premium-input" id="password" required>
                    </div>
                    <button type="submit" class="btn premium-btn w-100">${isRegister ? 'Sign Up' : 'Login'}</button>
                </form>
                <div class="text-center mt-4">
                    <a href="#" class="text-white-50 text-decoration-none" onclick="renderAuth(${!isRegister})">
                        ${isRegister ? 'Already have an account? Login' : 'Need an account? Register'}
                    </a>
                </div>
            </div>
        </div>
    `;

    document.getElementById('authForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Processing...';
        btn.disabled = true;

        const payload = {
            username: document.getElementById('username').value,
            password: document.getElementById('password').value
        };

        try {
            if (isRegister) {
                payload.email = document.getElementById('email').value;
                payload.role = document.getElementById('role').value;
                await apiCall('/register/', { method: 'POST', body: JSON.stringify(payload) });
                showToast('Registered successfully! Logging in...');
            }

            // Perform Login
            const loginRes = await apiCall('/login/', { 
                method: 'POST', 
                body: JSON.stringify({username: payload.username, password: payload.password}) 
            });
            localStorage.setItem('token', loginRes.access);
            initApp();
        } catch (e) {
            btn.innerHTML = isRegister ? 'Sign Up' : 'Login';
            btn.disabled = false;
        }
    });
};

const renderDashboard = async (user) => {
    document.getElementById('brandLogo').onclick = () => initApp();
    const container = document.getElementById('mainContainer');
    
    container.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-5">
            <h2 class="fw-bold">${user.role === 'RECRUITER' ? 'Your Posted Jobs' : 'Discover Opportunities'}</h2>
        </div>
        <div class="row g-4" id="dashboardContent">
            <!-- Loading Skeletons -->
            ${[1,2,3].map(() => `
                <div class="col-md-6 col-lg-4">
                    <div class="job-card skeleton" style="height: 200px;"></div>
                </div>
            `).join('')}
        </div>
    `;

    try {
        const jobs = await apiCall('/jobs/');
        const applications = user.role === 'CANDIDATE' ? await apiCall('/applications/') : [];
        const content = document.getElementById('dashboardContent');
        
        if (jobs.length === 0) {
            content.innerHTML = `<div class="col-12 text-center text-muted py-5">No jobs available right now.</div>`;
            return;
        }

        content.innerHTML = jobs.map(job => {
            const isOwner = job.created_by.id === user.id;
            const applied = user.role === 'CANDIDATE' ? applications.find(a => a.job === job.id) : null;
            
            let actionHtml = '';
            if (user.role === 'RECRUITER' && isOwner) {
                actionHtml = `
                    <div class="mt-4 pt-3 border-top border-secondary d-flex justify-content-between">
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteJob(${job.id})"><i class="bi bi-trash"></i> Delete</button>
                        <button class="btn btn-sm premium-btn ps-3 pe-3" onclick="viewApplications(${job.id})">See Applicants</button>
                    </div>`;
            } else if (user.role === 'CANDIDATE') {
                if (applied) {
                    actionHtml = `<div class="mt-4 pt-3 border-top border-secondary"><span class="status-badge status-applied"><i class="bi bi-check-circle"></i> ${applied.status}</span></div>`;
                } else {
                    actionHtml = `<div class="mt-4 pt-3 border-top border-secondary"><button class="btn btn-sm premium-btn w-100" onclick="applyJob(${job.id})">Apply Now</button></div>`;
                }
            }

            return `
                <div class="col-md-6 col-lg-4">
                    <div class="job-card h-100 d-flex flex-column">
                        <h4 class="fw-bold mb-1">${job.title}</h4>
                        <p class="text-accent-secondary mb-3"><i class="bi bi-building me-2"></i>${job.company_name}</p>
                        <p class="text-muted small mb-auto text-truncate" style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; white-space: normal;">${job.description}</p>
                        ${actionHtml}
                    </div>
                </div>
            `;
        }).join('');

    } catch (e) {
        document.getElementById('dashboardContent').innerHTML = `<div class="col-12 text-danger">Failed to load payload.</div>`;
    }
};

// --- Interactions ---

const applyJob = async (jobId) => {
    try {
        await apiCall('/applications/', {
            method: 'POST',
            body: JSON.stringify({ job: jobId })
        });
        showToast('Application submitted successfully!');
        initApp(); // Refresh
    } catch (e) {
        // Error already handled
    }
};

const deleteJob = async (jobId) => {
    if(!confirm('Are you sure you want to delete this job?')) return;
    try {
        await apiCall(`/jobs/${jobId}/`, { method: 'DELETE' });
        showToast('Job deleted.');
        initApp(); // Refresh
    } catch (e) {}
};

const viewApplications = async (jobId) => {
    try {
        const apps = await apiCall('/applications/');
        const jobApps = apps.filter(a => a.job === jobId);
        
        const list = document.getElementById('applicationsList');
        if (jobApps.length === 0) {
            list.innerHTML = `<div class="col-12 text-center text-muted">No applicants yet.</div>`;
        } else {
            list.innerHTML = jobApps.map(app => `
                <div class="col-12">
                    <div class="p-3 border rounded bg-dark border-secondary">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <strong class="text-white">${app.candidate_details.username}</strong>
                            <span class="status-badge status-applied">${app.status}</span>
                        </div>
                        <div class="text-white-50 small"><i class="bi bi-envelope"></i> ${app.candidate_details.email}</div>
                        <div class="text-muted small mt-2">Applied on: ${new Date(app.applied_at).toLocaleDateString()}</div>
                    </div>
                </div>
            `).join('');
        }
        
        const modal = new bootstrap.Modal(document.getElementById('applicationsModal'));
        modal.show();
    } catch (e) {}
};

// Handle Job Creation Form
document.getElementById('jobForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.innerHTML = 'Creating...';
    btn.disabled = true;

    try {
        await apiCall('/jobs/', {
            method: 'POST',
            body: JSON.stringify({
                title: document.getElementById('jobTitle').value,
                company_name: document.getElementById('jobCompany').value,
                description: document.getElementById('jobDescription').value
            })
        });
        showToast('Job posted successfully!');
        bootstrap.Modal.getInstance(document.getElementById('jobModal')).hide();
        e.target.reset();
        initApp();
    } catch (e) {
    } finally {
        btn.innerHTML = 'Create Job';
        btn.disabled = false;
    }
});

// --- Bootstrapper ---
const initApp = async () => {
    const token = localStorage.getItem('token');
    
    if (!token) {
        renderNav(null);
        renderAuth(false);
        return;
    }

    const user = await fetchCurrentUser();
    if (user) {
        renderNav(user);
        renderDashboard(user);
    }
};

// Start
document.addEventListener('DOMContentLoaded', initApp);
