
'use client';

import { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

// Data contoh sementara
const mockBurndownData = [
  { day: 'Day 1', ideal: 20, actual: 20 },
  { day: 'Day 2', ideal: 17, actual: 18 },
  { day: 'Day 3', ideal: 14, actual: 15 },
  { day: 'Day 4', ideal: 11, actual: 12 },
  { day: 'Day 5', ideal: 8, actual: 9 },
  { day: 'Day 6', ideal: 5, actual: 6 },
  { day: 'Day 7', ideal: 2, actual: 3 },
  { day: 'Day 8', ideal: 0, actual: 1 },
];

export default function AnalyticsPage() {
  const reportRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Data contoh KPI
  const completionPercentage = 85;
  const totalDone = 17;
  const totalTasks = 20;
  const totalPending = 3;

  // Fungsi unduh PDF
  const handleDownloadPDF = async () => {
    if (!reportRef.current || isGenerating) return;

    try {
      setIsGenerating(true);

      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: '#f9fafb',
      });

      const imageData = canvas.toDataURL('image/png');

      const pdf = new jsPDF('p', 'mm', 'a4');

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const margin = 10;
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = (canvas.height * contentWidth) / canvas.width;
      const usableHeight = pageHeight - margin * 2;

      let heightLeft = contentHeight;
      let position = margin;

      pdf.addImage(
        imageData,
        'PNG',
        margin,
        position,
        contentWidth,
        contentHeight,
      );

      heightLeft -= usableHeight;

      while (heightLeft > 0) {
        position = margin - (contentHeight - heightLeft);

        pdf.addPage();

        pdf.addImage(
          imageData,
          'PNG',
          margin,
          position,
          contentWidth,
          contentHeight,
        );

        heightLeft -= usableHeight;
      }

      pdf.save('Laporan-SprintTrack.pdf');
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      alert('Gagal mengunduh laporan PDF.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 space-y-6">

      {/* Tombol Unduh */}
      <div className="flex justify-end">
        <button
          onClick={handleDownloadPDF}
          disabled={isGenerating}
          className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
        >
          {isGenerating ? 'Menyiapkan PDF...' : 'Unduh Laporan PDF'}
        </button>
      </div>

      {/* Area yang akan masuk ke PDF */}
      <div ref={reportRef} className="bg-gray-50 space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Analitik & Laporan Sprint
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Visualisasi Burndown Chart dan rekap performa lintas divisi Tim Robotik Abinara.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">
              Tugas Selesai (Target ≥ 80%)
            </p>
            <p className="text-3xl font-bold text-green-600 mt-2">
              {completionPercentage}%
            </p>
            <p className="text-xs text-gray-400 mt-2">
              Persentase penyelesaian sprint
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">Tugas Selesai</p>
            <p className="text-3xl font-bold text-blue-600 mt-2">
              {totalDone} / {totalTasks}
            </p>
            <p className="text-xs text-gray-400 mt-2">
              Total task dalam sprint
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <p className="text-sm text-gray-500">Tugas Pending</p>
            <p className="text-3xl font-bold text-orange-500 mt-2">
              {totalPending}
            </p>
            <p className="text-xs text-gray-400 mt-2">
              Task yang belum selesai
            </p>
          </div>

        </div>

        {/* Burndown Chart */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-gray-900">
              Burndown Chart
            </h2>
            <p className="text-sm text-gray-500">
              Perbandingan sisa pekerjaan ideal dan aktual selama sprint.
            </p>
          </div>

          <div className="w-full h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={mockBurndownData}
                margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />

                <Line
                  type="monotone"
                  dataKey="ideal"
                  name="Ideal"
                  stroke="#9CA3AF"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  dot={false}
                />

                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Aktual"
                  stroke="#2563EB"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ringkasan Sprint */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h2 className="font-bold text-gray-900 mb-2">
            Ringkasan Sprint
          </h2>
          <p className="text-sm text-gray-600">
            Berdasarkan data contoh, sebanyak {totalDone} dari {totalTasks} tugas
            telah selesai dengan tingkat penyelesaian {completionPercentage}%.
            Terdapat {totalPending} tugas yang masih belum selesai.
          </p>
        </div>

        {/* Keterangan Data */}
        <p className="text-xs text-gray-400 text-center">
          Data yang ditampilkan merupakan data simulasi untuk pengujian tampilan.
        </p>

      </div>
    </div>
  );
}
