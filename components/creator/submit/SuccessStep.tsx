import React from "react";

const SuccessStep: React.FC = () => {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-center p-8">
      <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center mb-8 shadow-lg">
        <svg
          className="w-12 h-12 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={3}
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>
      <h3 className="text-3xl font-bold text-white mb-2">Success!</h3>
      <p className="text-slate-400">Video submitted for review.</p>
    </div>
  );
};

export default SuccessStep;
