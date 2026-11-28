import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getComplaint } from '../../api/complaints';
import { Complaint } from '../../types';
import { ComplaintDetail } from '../../components/Complaints/ComplaintDetail';
import { LoadingSpinner } from '../../components/UI/LoadingSpinner';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDetails = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getComplaint(id);
      setComplaint(data);
    } catch (err: any) {
      toast.error('Failed to load complaint details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  if (loading) {
    return (
      <div className="p-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="p-12 text-center text-slate-400">
        <p>Complaint not found.</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 text-emerald-400 underline text-sm"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg bg-navy-800 text-slate-300 hover:text-white hover:bg-navy-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <span>Case #{complaint.complaint_id}</span>
          </h1>
          <p className="text-xs text-slate-400">Detailed timeline, resolution logs, and SLA audit</p>
        </div>
      </div>

      <ComplaintDetail complaint={complaint} onUpdate={fetchDetails} />
    </div>
  );
};

export default ComplaintDetailPage;
