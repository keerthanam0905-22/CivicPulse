import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ComplaintForm } from '../../components/Complaints/ComplaintForm';
import { ArrowLeft } from 'lucide-react';

export const SubmitComplaintPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg bg-navy-800 text-slate-300 hover:text-white hover:bg-navy-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-2xl font-black text-white">File Civic Complaint</h1>
          <p className="text-xs text-slate-400">
            Submit an issue with location data, category classification, and photo evidence.
          </p>
        </div>
      </div>

      <ComplaintForm />
    </div>
  );
};

export default SubmitComplaintPage;
