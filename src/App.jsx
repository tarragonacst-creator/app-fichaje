import React, { useState, useEffect } from 'react';
import { Clock, User, LogIn, LogOut, Coffee, Play, History, CheckCircle2, AlertCircle, ArrowLeft, Calendar, Download, Shield, Users } from 'lucide-react';

// Datos de prueba (Empleados)
const initialEmployees = [
  { id: '1', name: 'Miguel Angel Gutierrez', department: 'Gerencia' },
  { id: '2', name: 'Dunia Lily ', department: 'Administración' },
  { id: '3', name: '-', department: '-' },
];

export default function App() {
  const [employees] = useState(initialEmployees);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [logs, setLogs] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [imageError, setImageError] = useState(false);
  const [currentView, setCurrentView] = useState('main'); // 'main' | 'history'
  const [isExporting, setIsExporting] = useState(false);

  // Actualizar el reloj cada segundo
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Determinar el estado actual del empleado seleccionado
  const getEmployeeStatus = (empId) => {
    if (!empId) return 'none';
    const empLogs = logs.filter((log) => log.employeeId === empId);
    if (empLogs.length === 0) return 'out';
    
    // El último registro determina el estado
    const lastLog = empLogs[empLogs.length - 1];
    switch (lastLog.type) {
      case 'in':
      case 'break_end':
        return 'working';
      case 'break_start':
        return 'on_break';
      case 'out':
        return 'out';
      default:
        return 'out';
    }
  };

  const status = getEmployeeStatus(selectedEmpId);

  // Manejar la acción de fichar
  const handlePunch = (type) => {
    if (!selectedEmpId) return;

    const newLog = {
      id: Math.random().toString(36).substr(2, 9),
      employeeId: selectedEmpId,
      type: type,
      timestamp: new Date().toISOString(),
    };

    setLogs([...logs, newLog]);
  };

  // Formatear hora
  const formatTime = (date) => {
    return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Traducción de tipos de registro para la tabla
  const getLogTypeName = (type) => {
    const types = {
      'in': 'Entrada',
      'out': 'Salida',
      'break_start': 'Inicio Pausa',
      'break_end': 'Fin Pausa'
    };
    return types[type] || type;
  };

  // Obtener color según el tipo de registro
  const getLogTypeColor = (type) => {
    const colors = {
      'in': 'text-green-600 bg-green-50 border-green-200',
      'out': 'text-red-600 bg-red-50 border-red-200',
      'break_start': 'text-orange-600 bg-orange-50 border-orange-200',
      'break_end': 'text-blue-600 bg-blue-50 border-blue-200'
    };
    return colors[type] || 'text-gray-600 bg-gray-50 border-gray-200';
  };

  // Función para exportar el global de TODOS los empleados y subirlo a Drive (Administrador)
  const exportGlobalToPDF = async () => {
    setIsExporting(true);

    try {
      const loadScript = (src) => {
        return new Promise((resolve, reject) => {
          if (document.querySelector(`script[src="${src}"]`)) return resolve();
          const script = document.createElement('script');
          script.src = src;
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      };

      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js');

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF();
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      // Filtrar registros de TODOS los empleados del mes actual
      const currentMonthLogs = logs.filter(log => {
        const logDate = new Date(log.timestamp);
        return logDate.getMonth() === currentMonth && logDate.getFullYear() === currentYear;
      });

      // Cabecera del Documento PDF
      doc.setFontSize(22);
      doc.setTextColor(0, 20, 90); 
      doc.text("CST MAIN SL", 14, 22);
      
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text("SAFETY & ENGINEERING SERVICES", 14, 28);
      
      doc.setFontSize(16);
      doc.setTextColor(0, 0, 0);
      const monthName = now.toLocaleString('es-ES', { month: 'long' });
      doc.text(`Registro Global de Jornada - ${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${currentYear}`, 14, 42);

      // Preparar datos para la tabla (Incluyendo nombre de empleado)
      const tableColumn = ["Empleado", "Fecha", "Día", "Hora", "Tipo de Registro"];
      const tableRows = [];

      // Ordenar cronológicamente (más antiguo primero)
      [...currentMonthLogs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).forEach(log => {
        const logDate = new Date(log.timestamp);
        const emp = employees.find(e => e.id === log.employeeId);
        const logData = [
          emp ? emp.name : 'Desconocido',
          logDate.toLocaleDateString('es-ES'),
          logDate.toLocaleDateString('es-ES', { weekday: 'long' }).charAt(0).toUpperCase() + logDate.toLocaleDateString('es-ES', { weekday: 'long' }).slice(1),
          formatTime(logDate),
          getLogTypeName(log.type)
        ];
        tableRows.push(logData);
      });

      // Dibujar la tabla
      doc.autoTable({
        startY: 50,
        head: [tableColumn],
        body: tableRows,
        theme: 'striped',
        headStyles: { fillColor: [0, 20, 90] }, 
        alternateRowStyles: { fillColor: [245, 247, 255] },
        emptyRecordMessage: "No hay fichajes registrados en este mes en toda la empresa.",
      });

      // Nombre del archivo solicitado: "fichajes [mes en curso]"
      const nombreMes = monthName.toLowerCase();
      const nombreArchivo = `fichajes ${nombreMes}.pdf`;

      // 1. Guardar copia local (opcional para el admin)
      doc.save(nombreArchivo);

      // 2. Enviar a Google Drive mediante el Webhook
      const GOOGLE_SCRIPT_URL = 'URL_DE_TU_WEBHOOK_AQUI'; 
      
      if (GOOGLE_SCRIPT_URL !== 'URL_DE_TU_WEBHOOK_AQUI') {
        const base64PDF = doc.output('datauristring');
        
        await fetch(GOOGLE_SCRIPT_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify({
            fileName: nombreArchivo,
            fileBase64: base64PDF
          })
        });
      }

    } catch (error) {
      console.error("Error generando PDF o conectando a Drive:", error);
    } finally {
      setIsExporting(false);
    }
  };

  // Función para exportar a PDF el mes actual (Historial personal - solo descarga local)
  const exportToPDF = async () => {
    if (!selectedEmpId || !selectedEmployee) return;
    setIsExporting(true);

    try {
      const loadScript = (src) => {
        return new Promise((resolve, reject) => {
          if (document.querySelector(`script[src="${src}"]`)) return resolve();
          const script = document.createElement('script');
          script.src = src;
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      };

      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js');

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF();
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const currentMonthLogs = logs.filter(log => {
        if (log.employeeId !== selectedEmpId) return false;
        const logDate = new Date(log.timestamp);
        return logDate.getMonth() === currentMonth && logDate.getFullYear() === currentYear;
      });

      doc.setFontSize(22);
      doc.setTextColor(0, 20, 90); 
      doc.text("CST MAIN SL", 14, 22);
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text("SAFETY & ENGINEERING SERVICES", 14, 28);
      
      doc.setFontSize(16);
      doc.setTextColor(0, 0, 0);
      const monthName = now.toLocaleString('es-ES', { month: 'long' });
      doc.text(`Registro de Jornada - ${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${currentYear}`, 14, 42);
      doc.setFontSize(12);
      doc.text(`Empleado: ${selectedEmployee.name}`, 14, 50);
      doc.text(`Departamento: ${selectedEmployee.department}`, 14, 56);

      const tableColumn = ["Fecha", "Día", "Hora", "Tipo de Registro"];
      const tableRows = [];

      [...currentMonthLogs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).forEach(log => {
        const logDate = new Date(log.timestamp);
        const logData = [
          logDate.toLocaleDateString('es-ES'),
          logDate.toLocaleDateString('es-ES', { weekday: 'long' }).charAt(0).toUpperCase() + logDate.toLocaleDateString('es-ES', { weekday: 'long' }).slice(1),
          formatTime(logDate),
          getLogTypeName(log.type)
        ];
        tableRows.push(logData);
      });

      doc.autoTable({
        startY: 65,
        head: [tableColumn],
        body: tableRows,
        theme: 'striped',
        headStyles: { fillColor: [0, 20, 90] },
        alternateRowStyles: { fillColor: [245, 247, 255] },
        emptyRecordMessage: "No hay fichajes registrados en este mes.",
      });

      // Solo descargamos localmente (No se envía a Drive)
      doc.save(`Fichajes_${selectedEmployee.name.replace(/\s+/g, '_')}_${monthName}_${currentYear}.pdf`);

    } catch (error) {
      console.error("Error generando PDF:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const selectedEmployee = employees.find(e => e.id === selectedEmpId);

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white text-[#00145A] p-4 shadow-sm border-b-4 border-[#00145A]">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-4">
            
            {/* Logo CST MAIN */}
            {!imageError ? (
              <img 
                src="Logo_Cabecera_CST_MAIN.png" 
                alt="CST MAIN SL" 
                className="h-10 md:h-14 object-contain"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-[#00145A]">
                <div className="flex items-center border-y border-[#00145A] px-1 py-0.5">
                  <span className="font-bold text-xl md:text-2xl tracking-wide mr-2">CST MAIN</span>
                  <span className="border-l border-[#00145A] pl-2 font-bold text-xl md:text-2xl">SL</span>
                </div>
                <span className="text-[8px] md:text-[10px] italic font-semibold tracking-[0.15em] mt-1">
                  SAFETY & ENGINEERING SERVICES
                </span>
              </div>
            )}

            <div className="flex items-center space-x-4">
              <h1 className="text-xl font-bold hidden sm:block border-l-2 border-gray-200 pl-4 text-gray-500">
                Control Horario
              </h1>
              <button 
                onClick={() => setCurrentView('admin')}
                className="hidden sm:flex items-center px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors border border-gray-200"
                title="Panel de Administración"
              >
                <Shield className="w-4 h-4 mr-1" />
                Admin
              </button>
            </div>
          </div>
          <div className="text-lg font-mono tracking-wider bg-gray-50 text-[#00145A] border border-gray-200 px-3 py-1 rounded-lg">
            {formatTime(currentTime)}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow p-4 md:p-6 max-w-5xl mx-auto w-full">
        {currentView === 'main' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            {/* Panel de Fichaje */}
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
              <div className="p-6 flex-grow border-b border-gray-100">
                <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <User className="w-5 h-5 mr-2 text-blue-600" />
                  Panel de Empleado
                </h2>
                
                {/* Selector de Empleado */}
                <div className="mb-6">
                  <label htmlFor="employee-select" className="block text-sm font-medium text-gray-700 mb-2">
                    Selecciona tu perfil
                  </label>
                  <select
                    id="employee-select"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50 text-gray-800 transition-colors"
                    value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                  >
                    <option value="">-- Seleccionar Empleado --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Estado Actual y Botón de Historial */}
                {selectedEmployee && (
                  <div className="mb-8 p-4 rounded-lg bg-gray-50 flex flex-col sm:flex-row items-start sm:items-center justify-between border border-gray-100 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Estado actual</p>
                      <p className="font-semibold text-gray-800 text-lg">
                        {status === 'working' && <span className="text-green-600 flex items-center"><CheckCircle2 className="w-5 h-5 mr-1"/> Trabajando</span>}
                        {status === 'on_break' && <span className="text-orange-600 flex items-center"><Coffee className="w-5 h-5 mr-1"/> En pausa</span>}
                        {status === 'out' && <span className="text-gray-600 flex items-center"><AlertCircle className="w-5 h-5 mr-1"/> Fuera de turno</span>}
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentView('history')}
                      className="w-full sm:w-auto flex items-center justify-center px-4 py-2 bg-[#00145A] text-white rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium shadow-sm focus:ring-2 focus:ring-offset-2 focus:ring-[#00145A]"
                    >
                      <History className="w-4 h-4 mr-2" />
                      Ver mi histórico
                    </button>
                  </div>
                )}

                {/* Botones de Acción */}
                <div className="grid grid-cols-2 gap-4">
                  <button
                    disabled={!selectedEmpId || status === 'working' || status === 'on_break'}
                    onClick={() => handlePunch('in')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all duration-200 ${
                      !selectedEmpId || status === 'working' || status === 'on_break'
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-green-50 border-green-500 text-green-700 hover:bg-green-100 shadow-sm hover:shadow active:scale-95'
                    }`}
                  >
                    <LogIn className="w-8 h-8 mb-2" />
                    <span className="font-medium">Entrada</span>
                  </button>

                  <button
                    disabled={!selectedEmpId || status === 'out' || status === 'on_break'}
                    onClick={() => handlePunch('out')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all duration-200 ${
                      !selectedEmpId || status === 'out' || status === 'on_break'
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-red-50 border-red-500 text-red-700 hover:bg-red-100 shadow-sm hover:shadow active:scale-95'
                    }`}
                  >
                    <LogOut className="w-8 h-8 mb-2" />
                    <span className="font-medium">Salida</span>
                  </button>

                  <button
                    disabled={!selectedEmpId || status !== 'working'}
                    onClick={() => handlePunch('break_start')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all duration-200 ${
                      !selectedEmpId || status !== 'working'
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-orange-50 border-orange-500 text-orange-700 hover:bg-orange-100 shadow-sm hover:shadow active:scale-95'
                    }`}
                  >
                    <Coffee className="w-8 h-8 mb-2" />
                    <span className="font-medium">Iniciar Pausa</span>
                  </button>

                  <button
                    disabled={!selectedEmpId || status !== 'on_break'}
                    onClick={() => handlePunch('break_end')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all duration-200 ${
                      !selectedEmpId || status !== 'on_break'
                        ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-blue-50 border-blue-500 text-blue-700 hover:bg-blue-100 shadow-sm hover:shadow active:scale-95'
                    }`}
                  >
                    <Play className="w-8 h-8 mb-2" />
                    <span className="font-medium">Fin de Pausa</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Panel de Historial Global */}
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden max-h-[600px]">
              <div className="p-6 border-b border-gray-100 bg-gray-50 flex justify-between items-center sticky top-0">
                <h2 className="text-lg font-semibold text-gray-800 flex items-center">
                  <History className="w-5 h-5 mr-2 text-blue-600" />
                  Historial General (Hoy)
                </h2>
                <span className="text-sm text-gray-500">{logs.length} registros</span>
              </div>
              
              <div className="overflow-y-auto p-4 flex-grow">
                {logs.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-3 py-10">
                    <History className="w-12 h-12 opacity-20" />
                    <p>No hay registros todavía.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[...logs].reverse().map((log) => {
                      const emp = employees.find(e => e.id === log.employeeId);
                      const date = new Date(log.timestamp);
                      
                      return (
                        <div key={log.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-100 bg-white hover:bg-gray-50 transition-colors">
                          <div className="flex flex-col">
                            <span className="font-medium text-gray-800">{emp?.name}</span>
                            <span className="text-xs text-gray-500">{date.toLocaleDateString('es-ES')}</span>
                          </div>
                          <div className="flex items-center space-x-4">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getLogTypeColor(log.type)}`}>
                              {getLogTypeName(log.type)}
                            </span>
                            <span className="font-mono font-medium text-gray-700 w-16 text-right">
                              {formatTime(date).substring(0, 5)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : currentView === 'history' && selectedEmployee ? (
          /* Nueva Vista de Historial Individual */
          <div className="w-full max-w-3xl mx-auto animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <button
                onClick={() => setCurrentView('main')}
                  className="flex items-center text-[#00145A] hover:text-blue-800 font-medium transition-colors bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-200"
                >
                  <ArrowLeft className="w-5 h-5 mr-2" />
                  Volver a la pantalla inicial
                </button>

                <button
                  onClick={exportToPDF}
                  disabled={isExporting}
                  className={`flex items-center px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-all ${
                    isExporting 
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                    : 'bg-green-600 text-white hover:bg-green-700 focus:ring-2 focus:ring-offset-2 focus:ring-green-600'
                  }`}
                >
                  <Download className={`w-4 h-4 mr-2 ${isExporting ? 'animate-bounce' : ''}`} />
                  {isExporting ? 'Generando PDF...' : 'Exportar Mes Actual (PDF)'}
                </button>
              </div>

              <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                <div className="p-6 border-b border-gray-100 bg-gray-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                      <Calendar className="w-6 h-6 mr-3 text-[#00145A]" />
                      Historial Personal
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">{selectedEmployee.name} - {selectedEmployee.department}</p>
                  </div>
                  <div className="hidden sm:block">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium border ${status === 'working' ? 'text-green-600 bg-green-50 border-green-200' : status === 'on_break' ? 'text-orange-600 bg-orange-50 border-orange-200' : 'text-gray-600 bg-gray-50 border-gray-200'}`}>
                      {status === 'working' ? 'Trabajando' : status === 'on_break' ? 'En pausa' : 'Fuera de turno'}
                    </span>
                  </div>
                </div>
                
                <div className="p-4 md:p-6">
                  {logs.filter(l => l.employeeId === selectedEmpId).length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-gray-400 py-12">
                      <History className="w-12 h-12 opacity-20 mb-3" />
                      <p>No tienes registros de fichaje todavía.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {[...logs]
                        .filter(log => log.employeeId === selectedEmpId)
                        .reverse()
                        .map((log) => {
                          const date = new Date(log.timestamp);
                          return (
                            <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-gray-100 bg-white shadow-sm hover:shadow-md transition-shadow gap-3">
                              <div className="flex items-center space-x-4">
                                <span className={`px-3 py-1.5 rounded-full text-sm font-semibold border ${getLogTypeColor(log.type)}`}>
                                  {getLogTypeName(log.type)}
                                </span>
                              </div>
                              <div className="flex flex-col items-start sm:items-end">
                                <span className="font-mono font-bold text-gray-800 text-xl">
                                  {formatTime(date).substring(0, 5)}
                                </span>
                                <span className="text-sm text-gray-500 font-medium capitalize">
                                  {date.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                </span>
                              </div>
                            </div>
                          );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          ) : currentView === 'admin' ? (
            /* Nueva Vista de Administración */
            <div className="w-full max-w-4xl mx-auto animate-fade-in">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <button
                  onClick={() => setCurrentView('main')}
                    className="flex items-center text-[#00145A] hover:text-blue-800 font-medium transition-colors bg-white px-4 py-2 rounded-lg shadow-sm border border-gray-200"
                  >
                    <ArrowLeft className="w-5 h-5 mr-2" />
                    Volver a la pantalla inicial
                  </button>

                  <button
                    onClick={exportGlobalToPDF}
                    disabled={isExporting}
                    className={`flex items-center px-5 py-3 rounded-lg text-sm font-bold shadow-md transition-all ${
                      isExporting 
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                      : 'bg-[#00145A] text-white hover:bg-blue-900 focus:ring-2 focus:ring-offset-2 focus:ring-[#00145A]'
                    }`}
                  >
                    <Download className={`w-5 h-5 mr-2 ${isExporting ? 'animate-bounce' : ''}`} />
                    {isExporting ? 'Procesando Documento...' : 'Sincronizar Mes Actual (Drive)'}
                  </button>
                </div>

                <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                  <div className="p-6 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-gray-800 flex items-center">
                        <Shield className="w-6 h-6 mr-3 text-[#00145A]" />
                        Panel de Administración
                      </h2>
                      <p className="text-sm text-gray-500 mt-1">Sincronización global de fichajes de toda la empresa con Google Drive.</p>
                    </div>
                    <div className="hidden sm:flex bg-blue-50 text-blue-800 px-4 py-2 rounded-lg items-center border border-blue-100">
                      <Users className="w-5 h-5 mr-2" />
                      <span className="font-semibold">{employees.length} Empleados</span>
                    </div>
                  </div>
                  
                  <div className="p-8 text-center bg-gray-50 flex flex-col items-center justify-center">
                    <div className="w-20 h-20 bg-blue-100 text-[#00145A] rounded-full flex items-center justify-center mb-6">
                      <Download className="w-10 h-10" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-800 mb-2">Generación de Documento Maestro</h3>
                    <p className="text-gray-600 max-w-lg mb-6">
                      Al pulsar el botón superior de sincronización, la aplicación compilará los registros de <strong>todos los empleados</strong> del mes en curso, generará el archivo maestro unificado y lo reemplazará automáticamente en la carpeta de Google Drive corporativa.
                    </p>
                    <div className="p-4 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg text-sm max-w-xl text-left">
                      <strong>Importante:</strong> Asegúrate de haber insertado la URL correcta de tu Webhook de Google Apps Script en el código de la aplicación (variable <code>GOOGLE_SCRIPT_URL</code>).
                    </div>
                  </div>
                </section>
              </div>
            ) : null}
      </main>
    </div>
  );
}