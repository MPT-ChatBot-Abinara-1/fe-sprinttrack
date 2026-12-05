
'use client';

import CountdownTimer from '@/components/gm/countdown-timer';
import GMProtectedRoute from '@/components/gm/gm-protected-route';
import { Users, Network, AlertTriangle } from 'lucide-react';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const dependencies = [
  {
    division: 'MEKANIK',
    tasks: [
      { name: 'Bracket Design', status: 'Siap Integrasi' },
      { name: 'Gripper', status: 'Dalam Pengerjaan' },
      { name: 'Robot Legs', status: 'Terkendala' },
    ],
  },
  {
    division: 'ELEKTRIK',
    tasks: [
      { name: 'Wiring Harness', status: 'Siap Integrasi' },
      { name: 'LiPo Battery Power', status: 'Dalam Pengerjaan' },
      { name: 'Fire Sensor & IMU BNO055', status: 'Terkendala' },
    ],
  },
  {
    division: 'PEMROGRAMAN',
    tasks: [
      { name: 'Maze Navigation', status: 'Dalam Pengerjaan' },
      { name: 'A* Path Planning', status: 'Siap Integrasi' },
      { name: 'Inverse Kinematics Servo Control', status: 'Dalam Pengerjaan' },
    ],
  },
];

const developers = [
  { name: 'Developer 1', tasks: 4 },
  { name: 'Developer 2', tasks: 3 },
  { name: 'Developer 3', tasks: 2 },
  { name: 'Developer 4', tasks: 5 },
];

export default function GMDashboardPage() {
  return (
    <GMProtectedRoute>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto space-y-6">

          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Executive Dashboard
            </h1>
            <p className="text-gray-500 mt-1">
              General Manager - Robot SAR Abinara-1
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <CountdownTimer />

            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Network className="text-blue-600" size={24} />
                <h2 className="font-semibold text-gray-900">
                  Inter-Division Dependencies
                </h2>
              </div>

              <p className="text-sm text-gray-500">
                Monitoring progress and blockers across divisions.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs">
                  Siap Integrasi
                </span>
                <span className="bg-yellow-100 text-yellow-700 px-3 py-1 rounded-full text-xs">
                  Dalam Pengerjaan
                </span>
                <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs">
                  Terkendala
                </span>
              </div>
            </div>

          </div>

          {/* Dependency Matrix */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">
              Dependency Matrix
            </h2>

            <div className="space-y-5">
              {dependencies.map((division) => (
                <div key={division.division}>
                  <h3 className="font-semibold text-sm text-gray-700 mb-2">
                    {division.division}
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {division.tasks.map((task) => (
                      <div
                        key={task.name}
                        className="border border-gray-200 rounded-lg p-3"
                      >
                        <p className="text-sm font-medium text-gray-800 mb-2">
                          {task.name}
                        </p>

                        <span
                          className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                            task.status === 'Siap Integrasi'
                              ? 'bg-green-100 text-green-700'
                              : task.status === 'Dalam Pengerjaan'
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {task.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Programming Workload */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center gap-2 mb-2">
              <Users className="text-blue-600" size={24} />
              <h2 className="font-semibold text-gray-900">
                Programming Workload
              </h2>
            </div>

            <p className="text-sm text-gray-500 mb-5">
              Perbandingan jumlah tugas aktif setiap developer.
            </p>

            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={developers}
                  margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="tasks"
                    name="Tugas Aktif"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Informasi Data */}
          <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-xl p-4">
            <AlertTriangle className="text-orange-600 shrink-0" size={20} />

            <p className="text-sm text-orange-800">
              Data dependensi dan beban kerja saat ini masih berupa contoh.
              Integrasi dengan data backend diperlukan agar informasi menjadi aktual.
            </p>
          </div>

        </div>
      </div>
    </GMProtectedRoute>
  );
}
