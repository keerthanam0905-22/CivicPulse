import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login as apiLogin } from '../../api/auth';
import { useAuth } from '../../hooks/useAuth';
import { Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Card } from '../../components/UI/Card';
import { Lock, Mail, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please provide email and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiLogin(email, password);
      login(data.access_token, data.user);
      toast.success(`Welcome back, ${data.user.full_name}!`);

      if (data.user.role === 'admin') {
        navigate('/admin');
      } else if (data.user.role === 'staff') {
        navigate('/staff');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Invalid email or password.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (role: 'citizen' | 'admin' | 'staff') => {
    if (role === 'admin') {
      setEmail('admin@civicpulse.gov');
      setPassword('Admin@123');
    } else if (role === 'staff') {
      setEmail('staff1@civicpulse.gov');
      setPassword('Staff@123');
    } else {
      setEmail('citizen1@example.com');
      setPassword('Citizen@123');
    }
  };

  return (
    <div className="min-h-screen bg-[#060d1f] flex flex-col md:flex-row">
      {/* Brand Hero Panel */}
      <div className="md:w-1/2 p-8 md:p-16 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-[#0a1628] via-[#060d1f] to-[#040814] border-b md:border-b-0 md:border-r border-navy-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10">
          <div className="flex items-center space-x-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-2xl text-white tracking-tight">CivicPulse</span>
              <p className="text-xs text-emerald-400 font-semibold tracking-wider uppercase">
                Intelligent Civic Governance Platform
              </p>
            </div>
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-6">
            Transforming Municipal Complaints Into <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">Swift Action.</span>
          </h1>

          <p className="text-slate-400 text-base leading-relaxed mb-8 max-w-lg">
            Empower citizens with geolocation tracking, automated duplicate detection, real-time SLA enforcement, and transparent municipal accountability.
          </p>

          <div className="space-y-4">
            <div className="flex items-center space-x-3 text-slate-300 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <span>Real-time GIS map visualization with cluster resolution</span>
            </div>
            <div className="flex items-center space-x-3 text-slate-300 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <span>Automated 100m proximity duplicate report filtering</span>
            </div>
            <div className="flex items-center space-x-3 text-slate-300 text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <span>End-to-end departmental SLA tracking & escalation system</span>
            </div>
          </div>
        </div>

        {/* Demo Fast-fill buttons */}
        <div className="relative z-10 mt-10 pt-6 border-t border-navy-800">
          <p className="text-xs uppercase font-bold tracking-wider text-slate-400 mb-3">
            Quick Demo Login:
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDemoCredentials('citizen')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 transition-all"
            >
              Citizen Demo
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('staff')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 transition-all"
            >
              Staff Demo (Roads)
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('admin')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20 transition-all"
            >
              Admin Demo
            </button>
          </div>
        </div>
      </div>

      {/* Form Panel */}
      <div className="md:w-1/2 p-8 md:p-16 flex items-center justify-center">
        <div className="w-full max-w-md">
          <Card className="p-8 border-navy-700 bg-[#0a1628]/80 shadow-2xl backdrop-blur-xl">
            <h2 className="text-2xl font-bold text-white mb-2">Sign in to your account</h2>
            <p className="text-sm text-slate-400 mb-6">
              Access your CivicPulse portal to monitor or manage municipal complaints.
            </p>

            {error && (
              <div className="mb-6 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Email Address"
                type="email"
                placeholder="name@civicpulse.gov"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                required
              />

              <Input
                label="Password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
                required
              />

              <Button type="submit" className="w-full py-3" loading={loading}>
                Sign In
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-navy-800 text-center">
              <p className="text-sm text-slate-400">
                Are you a new citizen?{' '}
                <Link to="/register" className="text-emerald-400 hover:text-emerald-300 font-semibold underline">
                  Register here
                </Link>
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
