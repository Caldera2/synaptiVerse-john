import { useState, useEffect, useRef } from 'react';
import { z } from 'zod';
import {
  MessageSquare,
  Calendar,
  Activity,
  Shield,
  Settings,
  Send,
  User,
  BrainCircuit,
  Search,
  Bell,
  HeartPulse,
  Building2,
  Stethoscope,
  CheckCircle2,
  Upload,
  ArrowRight,
  ChevronRight,
  Sparkles,
  Siren,
  KeyRound,
  Hospital,
} from 'lucide-react';
import './App.css';

interface Message {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: Date;
  type?: 'ai_thinking' | 'system' | 'standard';
}

function App() {
  const [screen, setScreen] = useState<'auth' | 'onboarding' | 'dashboard'>('auth');
  const [portal, setPortal] = useState<'patient' | 'provider'>('patient');

  const [authErrors, setAuthErrors] = useState<Record<string, string>>({});
  const [patientForm, setPatientForm] = useState({ email: '', password: '' });
  const [providerForm, setProviderForm] = useState({ facilityId: '', adminEmail: '', password: '' });

  const [step, setStep] = useState(1);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [hospitalName, setHospitalName] = useState('');
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [integrationMode, setIntegrationMode] = useState<'assisted' | 'full' | 'sandbox'>('assisted');
  const [apiEndpoint, setApiEndpoint] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'agent',
      text: "Welcome to ClinicaFlow Healthcare! 🏥\n\nI'm your AI Appointment Coordinator. I can help you schedule medical appointments, analyze symptoms, and find the right specialist. How can I assist you today?",
      timestamp: new Date(),
      type: 'standard'
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const patientSchema = z.object({
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
  });

  const providerSchema = z.object({
    facilityId: z.string().min(4, 'Facility ID is required'),
    adminEmail: z.string().email('Enter a valid admin email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  });

  const step1Schema = z.object({
    hospitalName: z.string().min(2, 'Hospital name is required'),
    licenseFile: z.any().refine((v) => Boolean(v), 'License upload is required'),
  });

  const step2Schema = z.object({
    departments: z.array(z.string()).min(1, 'Select at least one department'),
  });

  const step3Schema = z.object({
    integrationMode: z.enum(['assisted', 'full', 'sandbox']),
    apiEndpoint: z.string().url('Enter a valid endpoint URL'),
    webhookSecret: z.string().min(12, 'Webhook secret must be at least 12 characters'),
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const chatEndpoint = '/chat';

  const handleSend = async () => {
    if (!inputValue.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputValue,
      timestamp: new Date(),
      type: 'standard'
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsThinking(true);

    try {
      const response = await fetch(chatEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: inputValue }),
      });

      if (!response.ok) {
        throw new Error(`Chat request failed with status ${response.status}`);
      }
      
      const data = await response.json();
      
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        text: data.response,
        timestamp: new Date(),
        type: 'standard'
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error("Error communicating with agent:", error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        text: "I'm having trouble connecting to the medical network. Please ensure the backend agents are running.",
        timestamp: new Date(),
        type: 'standard'
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const submitPatientLogin = () => {
    const result = patientSchema.safeParse(patientForm);
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setAuthErrors({
        email: fieldErrors.email?.[0] ?? '',
        password: fieldErrors.password?.[0] ?? '',
      });
      return;
    }
    setAuthErrors({});
    setScreen('dashboard');
  };

  const submitProviderLogin = () => {
    const result = providerSchema.safeParse(providerForm);
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setAuthErrors({
        facilityId: fieldErrors.facilityId?.[0] ?? '',
        adminEmail: fieldErrors.adminEmail?.[0] ?? '',
        password: fieldErrors.password?.[0] ?? '',
      });
      return;
    }
    setAuthErrors({});
    setScreen('onboarding');
  };

  const toggleDepartment = (name: string) => {
    setDepartments((prev) => (prev.includes(name) ? prev.filter((d) => d !== name) : [...prev, name]));
  };

  const nextStep = () => {
    if (step === 1) {
      const result = step1Schema.safeParse({ hospitalName, licenseFile });
      if (!result.success) {
        const fieldErrors = result.error.flatten().fieldErrors;
        setStepErrors({
          hospitalName: fieldErrors.hospitalName?.[0] ?? '',
          licenseFile: fieldErrors.licenseFile?.[0] ?? '',
        });
        return;
      }
      setStepErrors({});
      setStep(2);
      return;
    }
    if (step === 2) {
      const result = step2Schema.safeParse({ departments });
      if (!result.success) {
        const fieldErrors = result.error.flatten().fieldErrors;
        setStepErrors({ departments: fieldErrors.departments?.[0] ?? '' });
        return;
      }
      setStepErrors({});
      setStep(3);
      return;
    }
    const result = step3Schema.safeParse({ integrationMode, apiEndpoint, webhookSecret });
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors;
      setStepErrors({
        integrationMode: fieldErrors.integrationMode?.[0] ?? '',
        apiEndpoint: fieldErrors.apiEndpoint?.[0] ?? '',
        webhookSecret: fieldErrors.webhookSecret?.[0] ?? '',
      });
      return;
    }
    setStepErrors({});
    setScreen('dashboard');
  };

  if (screen === 'auth') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="portal-switch">
            <button className={portal === 'patient' ? 'active' : ''} onClick={() => { setPortal('patient'); setAuthErrors({}); }}>
              <User size={16} />
              For Patients
            </button>
            <button className={portal === 'provider' ? 'active' : ''} onClick={() => { setPortal('provider'); setAuthErrors({}); }}>
              <Hospital size={16} />
              For Healthcare Providers
            </button>
          </div>

          {portal === 'patient' ? (
            <div className="auth-panel patient-panel">
              <h1>Welcome Back</h1>
              <p>Sign in to access your medical dashboard and AI care assistant.</p>
              <label>Email</label>
              <input
                value={patientForm.email}
                onChange={(e) => setPatientForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="you@example.com"
              />
              {authErrors.email ? <span className="error-text">{authErrors.email}</span> : null}

              <label>Password</label>
              <input
                type="password"
                value={patientForm.password}
                onChange={(e) => setPatientForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Enter password"
              />
              {authErrors.password ? <span className="error-text">{authErrors.password}</span> : null}

              <button className="primary-btn" onClick={submitPatientLogin}>
                Log In
                <ArrowRight size={16} />
              </button>
              <button className="google-btn" type="button">
                <Sparkles size={16} />
                Sign in with Google
              </button>

              <div className="emergency-note">
                <Siren size={16} />
                For life-threatening emergencies, call your local emergency number immediately.
              </div>
            </div>
          ) : (
            <div className="auth-panel provider-panel">
              <h1>Provider Access</h1>
              <p>Secure administrative sign-in for institutions and clinical teams.</p>
              <label>Facility ID</label>
              <input
                value={providerForm.facilityId}
                onChange={(e) => setProviderForm((prev) => ({ ...prev, facilityId: e.target.value }))}
                placeholder="FAC-001245"
              />
              {authErrors.facilityId ? <span className="error-text">{authErrors.facilityId}</span> : null}

              <label>Admin Credentials</label>
              <input
                value={providerForm.adminEmail}
                onChange={(e) => setProviderForm((prev) => ({ ...prev, adminEmail: e.target.value }))}
                placeholder="admin@hospital.org"
              />
              {authErrors.adminEmail ? <span className="error-text">{authErrors.adminEmail}</span> : null}

              <input
                type="password"
                value={providerForm.password}
                onChange={(e) => setProviderForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Admin password"
              />
              {authErrors.password ? <span className="error-text">{authErrors.password}</span> : null}

              <button className="primary-btn" onClick={submitProviderLogin}>
                Continue to Registration
                <ChevronRight size={16} />
              </button>
              <div className="facility-lock">
                <KeyRound size={16} />
                Encrypted facility-level authentication and audit logging enabled.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'onboarding') {
    return (
      <div className="onboarding-page">
        <section className="onboarding-main">
          <h1>Hospital Registration</h1>
          <div className="stepper">
            {[1, 2, 3].map((s) => (
              <div key={s} className={`step ${step >= s ? 'current' : ''}`}>
                {step > s ? <CheckCircle2 size={16} /> : <span>{s}</span>}
                <small>{s === 1 ? 'Entity' : s === 2 ? 'Departments' : 'AI Settings'}</small>
              </div>
            ))}
          </div>

          <div className="step-card">
            {step === 1 ? (
              <>
                <h2>Basic Entity Info</h2>
                <label>Hospital Name</label>
                <input value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} placeholder="Example General Hospital" />
                {stepErrors.hospitalName ? <span className="error-text">{stepErrors.hospitalName}</span> : null}

                <label>License Upload</label>
                <label className="upload-zone">
                  <Upload size={18} />
                  <span>{licenseFile ? licenseFile.name : 'Drop your license file or click to upload'}</span>
                  <input
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setLicenseFile(file);
                    }}
                  />
                </label>
                {stepErrors.licenseFile ? <span className="error-text">{stepErrors.licenseFile}</span> : null}
              </>
            ) : null}

            {step === 2 ? (
              <>
                <h2>Department Selection</h2>
                <p className="step-note">Select your operational care units.</p>
                <div className="chip-wrap">
                  {['Cardiology', 'ER', 'Pediatrics'].map((dep) => (
                    <button
                      key={dep}
                      className={`chip ${departments.includes(dep) ? 'selected' : ''}`}
                      onClick={() => toggleDepartment(dep)}
                      type="button"
                    >
                      <Stethoscope size={14} />
                      {dep}
                    </button>
                  ))}
                </div>
                {stepErrors.departments ? <span className="error-text">{stepErrors.departments}</span> : null}
              </>
            ) : null}

            {step === 3 ? (
              <>
                <h2>AI Integration Settings</h2>
                <label>Integration Mode</label>
                <select value={integrationMode} onChange={(e) => setIntegrationMode(e.target.value as 'assisted' | 'full' | 'sandbox')}>
                  <option value="assisted">Assisted Triage</option>
                  <option value="full">Full Workflow Automation</option>
                  <option value="sandbox">Sandbox Evaluation</option>
                </select>

                <label>API Endpoint</label>
                <input value={apiEndpoint} onChange={(e) => setApiEndpoint(e.target.value)} placeholder="https://api.your-hospital.org/v1/events" />
                {stepErrors.apiEndpoint ? <span className="error-text">{stepErrors.apiEndpoint}</span> : null}

                <label>Webhook Secret</label>
                <input value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder="Enter secure webhook secret" />
                {stepErrors.webhookSecret ? <span className="error-text">{stepErrors.webhookSecret}</span> : null}
              </>
            ) : null}

            <div className="step-actions">
              {step > 1 ? <button className="ghost-btn" onClick={() => setStep((prev) => prev - 1)}>Back</button> : null}
              <button className="primary-btn" onClick={nextStep}>
                {step < 3 ? 'Continue' : 'Complete Registration'}
              </button>
            </div>
          </div>
        </section>

        <aside className="onboarding-side">
          <h3>Why join our AI network</h3>
          <div className="benefit">
            <Building2 size={18} />
            Faster onboarding for clinical systems and teams.
          </div>
          <div className="benefit">
            <BrainCircuit size={18} />
            Decision-support AI tuned for institutional workflows.
          </div>
          <div className="benefit">
            <Shield size={18} />
            Compliance-first architecture with secure audit trails.
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar glass">
        <div className="logo">
          <div className="logo-icon">
            <BrainCircuit size={20} color="white" />
          </div>
          <span>ClinicaFlow</span>
        </div>

        <nav className="nav-menu">
          <div 
            className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={18} />
            <span>Consultation</span>
          </div>
          <div 
            className={`nav-item ${activeTab === 'appointments' ? 'active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            <Calendar size={18} />
            <span>Appointments</span>
          </div>
          <div className="nav-item">
            <Activity size={18} />
            <span>Health Vitals</span>
          </div>
          <div className="nav-item">
            <Shield size={18} />
            <span>Secure Vault</span>
          </div>
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <div className="nav-item">
            <Settings size={18} />
            <span>Settings</span>
          </div>
          <div className="user-profile glass-hover" style={{ marginTop: '1rem', padding: '1rem', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={16} />
            </div>
            <div style={{ fontSize: '0.8rem' }}>
              <div style={{ fontWeight: 600 }}>Demo Patient</div>
              <div style={{ color: 'var(--text-muted)' }}>Pro Member</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="chat-section glass">
        <header className="chat-header">
          <div>
            <h3>AI Health Assistant</h3>
            <div className="agent-badge">
              <div className="status-dot"></div>
              <span style={{ color: 'var(--text-secondary)' }}>Active Agent: Coordinator-Core</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div className="glass-hover" style={{ padding: '0.5rem', borderRadius: '8px', cursor: 'pointer' }}>
              <Search size={20} />
            </div>
            <div className="glass-hover" style={{ padding: '0.5rem', borderRadius: '8px', cursor: 'pointer' }}>
              <Bell size={20} />
            </div>
          </div>
        </header>

        <div className="message-list">
          {messages.map((msg) => (
            <div key={msg.id} className={`message-bubble ${msg.sender === 'user' ? 'message-patient' : 'message-agent'} animate-fade`}>
              {msg.sender === 'agent' && <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', marginBottom: '0.25rem', fontWeight: 600 }}>CLINICAFLOW AI</div>}
              <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
              <div style={{ fontSize: '0.65rem', marginTop: '0.5rem', opacity: 0.6, textAlign: msg.sender === 'user' ? 'right' : 'left' }}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
          {isThinking && (
            <div className="message-bubble message-agent animate-fade" style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
               <div className="dot-typing"></div>
               <span style={{ fontSize: '0.8rem', fontStyle: 'italic', marginLeft: '8px' }}>Processing MeTTa Graph...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-container">
          <div className="chat-input-wrapper">
            <input 
              type="text" 
              className="chat-input" 
              placeholder="Describe your symptoms (e.g. 'I have a sharp pain in my lower back')..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            />
            <button className="send-button" onClick={handleSend}>
              <Send size={18} />
            </button>
          </div>
        </div>
      </main>

      {/* Right Intelligence Panel */}
      <aside className="insight-panel">
        <div className="insight-card glass animate-fade">
          <div className="card-title">
            <BrainCircuit size={20} color="#6366f1" />
            <span>MeTTa Reasoning</span>
          </div>
          <div className="metta-node">
            (match &db ($symptom head_pain) (suggests $specialist neurology))
          </div>
          <div className="metta-node active">
            (infer (has_symptom patient_01 migraine) {'=>'} high_urgency)
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '1rem' }}>
            Real-time symbolic inference active.
          </div>
        </div>

        <div className="insight-card glass animate-fade" style={{ animationDelay: '0.1s' }}>
          <div className="card-title">
            <HeartPulse size={20} color="#10b981" />
            <span>Health Metrics</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>HEART RATE</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>72 BPM</div>
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SPO2</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>98%</div>
            </div>
          </div>
          <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
            <div style={{ width: '70%', height: '100%', background: 'var(--accent-secondary)' }}></div>
          </div>
        </div>

        <div className="insight-card glass animate-fade" style={{ animationDelay: '0.2s', flex: 1 }}>
          <div className="card-title">
            <Calendar size={20} color="#f59e0b" />
            <span>Upcoming</span>
          </div>
          <div className="condition-list">
            <div className="condition-item">
              <div>
                <div style={{ fontWeight: 600 }}>Neurology Consultation</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Dr. Sarah Chen</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.8rem' }}>Apr 20</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent-secondary)' }}>Confirmed</div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export default App;
