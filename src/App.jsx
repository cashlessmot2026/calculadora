import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, Archive, ArrowDownToLine, BadgeCheck, Calculator, Check, ChevronRight,
  CircleAlert, Clock3, Cpu, Download, FileText, Gauge, History, Layers3,
  Lightbulb, Package, Plus, Printer, RotateCcw, Save, ShieldCheck,
  SlidersHorizontal, Sparkles, Trash2, TrendingUp, Wallet, Zap
} from 'lucide-react';

import { MAX_MARGIN, calculate, fixed, initialForm, money, number } from './calc.js';
import { useQuotes } from './useQuotes.js';

const STORAGE_KEY = 'printcost3d.form.v1';
// Datos de cada trabajo; el resto (tarifas, potencias, margen) se conserva al limpiar.
const JOB_FIELDS = ['projectName', 'clientName', 'grams', 'printHours', 'printMinutes', 'quantity', 'piecesPerPlate', 'measuredKwh', 'laborHours', 'laborMinutes', 'designProject', 'extrasPiece', 'targetPrice'];

const csvCell = (cell) => {
  let text = String(cell ?? '');
  if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

function Field({ label, value, onChange, suffix, prefix, type = 'number', placeholder, min = 0, step = 'any', hint, wide = false }) {
  return (
    <label className={`field ${wide ? 'field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      <span className="input-wrap">
        {prefix && <span className="input-affix">{prefix}</span>}
        <input type={type} min={min} step={step} value={value} placeholder={placeholder || '0'} onChange={(e) => onChange(e.target.value)} />
        {suffix && <span className="input-affix">{suffix}</span>}
      </span>
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

function SectionCard({ icon: Icon, title, subtitle, children, className = '' }) {
  return (
    <section className={`panel section-card ${className}`}>
      <div className="section-heading">
        <span className="section-icon"><Icon size={18} /></span>
        <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
      </div>
      {children}
    </section>
  );
}

const SYNC_LABEL = { idle: 'Sincronizado', syncing: 'Sincronizando…', offline: 'Pendiente de sincronizar' };

function App() {
  const [form, setForm] = useState(() => {
    try { return { ...initialForm, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; }
    catch { return initialForm; }
  });
  const { quotes, addQuote, removeQuote, syncState, syncNow, code, connect } = useQuotes();
  const [tab, setTab] = useState('calculator');
  const [toast, setToast] = useState('');
  const toastTimer = useRef(0);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(form)); } catch { /* almacenamiento lleno o bloqueado */ }
  }, [form]);

  const result = useMemo(() => calculate(form), [form]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const notify = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const saveQuote = () => {
    const quote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: form.projectName.trim() || 'Pieza sin nombre',
      material: form.material,
      createdAt: new Date().toISOString(),
      form: { ...form },
      result: { ...result },
    };
    addQuote(quote);
    notify('Cotización guardada.');
  };

  const loadQuote = (quote) => {
    setForm({ ...initialForm, ...quote.form });
    setTab('calculator');
    notify('Cotización cargada para editar.');
  };

  const deleteQuote = (id) => {
    removeQuote(id);
    notify('Cotización eliminada.');
  };

  const exportQuotes = () => {
    const rows = [
      ['Proyecto', 'Fecha', 'Material', 'Cantidad', 'Costo unitario', 'Precio sugerido', 'Precio cobrado', 'Ganancia proyecto', 'Margen efectivo'],
      ...quotes.map((quote) => [
        quote.name,
        new Date(quote.createdAt).toLocaleString('es-CO'),
        quote.material,
        quote.result.quantity,
        Math.round(quote.result.unitCost),
        Math.round(quote.result.suggestedUnitPrice),
        Math.round(quote.result.chargedUnitPrice),
        Math.round(quote.result.projectProfit),
        `${quote.result.effectiveMargin.toFixed(2).replace('.', ',')}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(';')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'historial-cotizaciones-3d.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const printQuote = () => window.print();
  const resetForm = () => {
    setForm((current) => ({ ...current, ...Object.fromEntries(JOB_FIELDS.map((key) => [key, initialForm[key]])) }));
    notify('Pieza nueva. Tus tarifas y margen se conservaron.');
  };

  const status = result.unitCost <= 0
    ? { label: 'Completa tus costos', detail: 'Agrega el precio del material, la energía y la mano de obra.', kind: 'neutral', icon: Lightbulb }
    : result.chargedUnitPrice < result.unitCost
      ? { label: 'Estás cotizando por debajo del costo', detail: 'El precio ingresado genera pérdida por pieza.', kind: 'danger', icon: CircleAlert }
      : result.missing.length
        ? { label: 'Faltan costos por ingresar', detail: `Están en 0: ${result.missing.join(', ')}. El costo real es mayor.`, kind: 'warning', icon: CircleAlert }
      : result.targetReached
        ? { label: 'Margen objetivo alcanzado', detail: 'El precio cubre los costos y alcanza la ganancia definida.', kind: 'good', icon: BadgeCheck }
        : { label: 'Por debajo del margen objetivo', detail: 'Hay ganancia, pero es inferior al porcentaje que configuraste.', kind: 'warning', icon: TrendingUp };
  const StatusIcon = status.icon;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Layers3 size={23} strokeWidth={2.4} /></div>
          <div><strong>PrintCost <span>3D</span></strong><small>SMART QUOTING</small></div>
        </div>
        <div className="side-label">HERRAMIENTAS</div>
        <button className={`nav-item ${tab === 'calculator' ? 'active' : ''}`} onClick={() => setTab('calculator')}><Calculator size={18} /> Cotizador <ChevronRight size={16} /></button>
        <button className={`nav-item ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}><History size={18} /> Historial <span className="nav-count">{quotes.length}</span></button>
        <div className="side-divider" />
        <div className="machine-mini">
          <div className="machine-icon"><Cpu size={18} /></div>
          <div><small>IMPRESORA ACTIVA</small><strong>{form.machine}</strong><span>Perfil editable</span></div>
          <span className="online-dot" />
        </div>
        <div className="sidebar-foot"><ShieldCheck size={15} /> Historial privado por código</div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Producción</span><ChevronRight size={14} /><strong>{tab === 'calculator' ? 'Cotizador de piezas' : 'Historial de cotizaciones'}</strong></div>
          <div className="top-actions"><span className="local-tag"><span /> {SYNC_LABEL[syncState]}</span><div className="avatar">3D</div></div>
        </header>

        {tab === 'calculator' ? (
          <>
            <div className="page-intro">
              <div><div className="eyebrow"><Sparkles size={13} /> CALCULADORA DE PRODUCCIÓN</div><h1>Cotiza tu próxima <span>pieza 3D.</span></h1><p>Conoce el costo real de fabricación y define un precio de venta rentable.</p></div>
              <div className="intro-actions"><button className="btn btn-ghost" onClick={resetForm}><RotateCcw size={16} /> Limpiar</button><button className="btn btn-primary" onClick={saveQuote}><Save size={16} /> Guardar cotización</button></div>
            </div>

            <div className="workspace">
              <div className="form-column">
                <SectionCard icon={Package} title="1. Detalles de la pieza" subtitle="Identifica el trabajo y los datos del laminador.">
                  <div className="form-grid">
                    <Field wide label="Nombre del proyecto o pieza" type="text" value={form.projectName} onChange={(v) => update('projectName', v)} placeholder="Ej. Soporte para cámara" />
                    <Field wide label="Cliente (opcional)" type="text" value={form.clientName} onChange={(v) => update('clientName', v)} placeholder="Aparece en la cotización impresa" />
                    <label className="field"><span className="field-label">Impresora</span><select value={form.machine} onChange={(e) => update('machine', e.target.value)}><option>Creality K2 Combo</option><option>Otra impresora</option></select></label>
                    <label className="field"><span className="field-label">Material</span><select value={form.material} onChange={(e) => update('material', e.target.value)}>{['PLA', 'PLA+', 'PETG', 'ABS', 'TPU', 'ASA', 'PLA-CF', 'Otro'].map((item) => <option key={item}>{item}</option>)}</select></label>
                    <Field label="Material estimado" value={form.grams} onChange={(v) => update('grams', v)} suffix="gramos" hint="Gramos totales de la impresión según tu laminador." />
                    <Field label="Precio del filamento" value={form.pricePerKg} onChange={(v) => update('pricePerKg', v)} prefix="$" suffix="COP / kg" hint={`Equivale a $${fixed(result.materialPricePerGram, 2)} COP por gramo.`} />
                    <Field label="Desperdicio / soportes" value={form.wastePct} onChange={(v) => update('wastePct', v)} suffix="%" hint="Reserva material para purgas, soportes o fallos." />
                    <Field label="Cantidad de piezas" value={form.quantity} onChange={(v) => update('quantity', v)} suffix="unidades" min="1" step="1" />
                    <Field label="Piezas por impresión" value={form.piecesPerPlate} onChange={(v) => update('piecesPerPlate', v)} suffix="por cama" min="1" step="1" hint="Cuántas salen juntas. Gramos, tiempo y energía se reparten entre ellas." />
                  </div>
                </SectionCard>

                <SectionCard icon={Clock3} title="2. Tiempo de impresión" subtitle="Introduce el tiempo total que muestra Creality Print.">
                  <div className="form-grid form-grid-3">
                    <Field label="Horas" value={form.printHours} onChange={(v) => update('printHours', v)} suffix="h" step="1" />
                    <Field label="Minutos" value={form.printMinutes} onChange={(v) => update('printMinutes', v)} suffix="min" step="1" />
                    <div className="mini-stat"><span>Tiempo total</span><strong>{Math.floor(result.printMinutes / 60)}h {Math.round(result.printMinutes % 60)}m</strong><small>{result.plates} {result.plates === 1 ? 'impresión' : 'impresiones'} en el pedido</small></div>
                  </div>
                </SectionCard>

                <SectionCard icon={Zap} title="3. Consumo de energía" subtitle="Calcula el costo eléctrico de la impresión en kWh.">
                  <div className="mode-switch"><button className={form.energyMode === 'phases' ? 'selected' : ''} onClick={() => update('energyMode', 'phases')}><Activity size={15} /> Estimar por fases</button><button className={form.energyMode === 'measured' ? 'selected' : ''} onClick={() => update('energyMode', 'measured')}><Gauge size={15} /> Consumo medido</button></div>
                  {form.energyMode === 'phases' ? (
                    <>
                      <div className="phase-box">
                        <div className="phase-title"><span className="phase-number">01</span><div><strong>Arranque / calentamiento</strong><small>Primeros minutos de la impresión</small></div></div>
                        <div className="form-grid form-grid-2"><Field label="Potencia de esta fase" value={form.warmupPowerW} onChange={(v) => update('warmupPowerW', v)} suffix="W" /><Field label="Duración de esta fase" value={form.warmupMinutes} onChange={(v) => update('warmupMinutes', v)} suffix="min" /></div>
                      </div>
                      <div className="phase-box phase-box-second">
                        <div className="phase-title"><span className="phase-number">02</span><div><strong>Impresión en funcionamiento</strong><small>Promedio de potencia durante el resto del trabajo</small></div></div>
                        <Field label="Potencia promedio estimada" value={form.printPowerW} onChange={(v) => update('printPowerW', v)} suffix="W" hint={`Equivale a ${fixed(number(form.printPowerW) / 60, 1)} Wh por minuto.`} />
                      </div>
                      <div className="energy-caution"><CircleAlert size={14} /><span><strong>Punto de partida:</strong> 200 W los primeros 6 minutos y luego 5 Wh por minuto (300 W). Mide tu impresora con un vatímetro y ajusta estos valores.</span></div>
                    </>
                  ) : (
                    <div className="form-grid form-grid-2"><Field label="Consumo total medido" value={form.measuredKwh} onChange={(v) => update('measuredKwh', v)} suffix="kWh" hint={form.measuredKwh === '' ? 'Sin lectura: por ahora se usa la estimación por fases.' : 'Lectura del medidor para una impresión completa.'} /><div className="measurement-note"><Gauge size={18} /><span>Este valor reemplaza la estimación por fases.</span></div></div>
                  )}
                  <div className="form-grid form-grid-2 energy-footer"><Field label="Tarifa de energía" value={form.tariffKwh} onChange={(v) => update('tariffKwh', v)} prefix="$" suffix="COP / kWh" hint="Usa el valor de tu factura eléctrica." /><div className="energy-preview"><span>Consumo por impresión</span><strong>{fixed(result.energyKwh, 3)} <small>kWh</small></strong><em>Costo por pieza: {money(result.energyCost)}</em></div></div>
                </SectionCard>

                <SectionCard icon={Wallet} title="4. Mano de obra y gastos" subtitle="Incluye el trabajo humano y los costos adicionales del proyecto.">
                  <div className="form-grid form-grid-2">
                    <Field label="Horas de trabajo por pieza" value={form.laborHours} onChange={(v) => update('laborHours', v)} suffix="h" hint="Preparación, retirar soportes, lijado, armado, etc." />
                    <Field label="Minutos adicionales" value={form.laborMinutes} onChange={(v) => update('laborMinutes', v)} suffix="min" />
                    <Field label="Valor de la hora de trabajo" value={form.laborRate} onChange={(v) => update('laborRate', v)} prefix="$" suffix="COP / hora" />
                    <Field label="Uso / depreciación de máquina" value={form.machineHourly} onChange={(v) => update('machineHourly', v)} prefix="$" suffix="COP / hora" hint="Opcional: reserva para desgaste y vida útil." />
                    <Field label="Diseño o modelado 3D" value={form.designProject} onChange={(v) => update('designProject', v)} prefix="$" suffix="COP / proyecto" hint="Se distribuye entre la cantidad de piezas." />
                    <Field label="Otros gastos por pieza" value={form.extrasPiece} onChange={(v) => update('extrasPiece', v)} prefix="$" suffix="COP" hint="Pintura, pegamento, tornillos u otros." />
                    <Field label="Empaque por pieza" value={form.packagingPiece} onChange={(v) => update('packagingPiece', v)} prefix="$" suffix="COP" />
                    <Field label="Costos indirectos" value={form.overheadPct} onChange={(v) => update('overheadPct', v)} suffix="%" hint="Administración, internet, alquiler, etc." />
                  </div>
                </SectionCard>

                <SectionCard icon={SlidersHorizontal} title="5. Ganancia y precio de venta" subtitle="Configura el margen que deseas obtener y valida tu precio.">
                  <div className="form-grid form-grid-2">
                    <Field label="Margen de ganancia deseado" value={form.marginPct} onChange={(v) => update('marginPct', v)} suffix="%" hint={number(form.marginPct) > MAX_MARGIN ? `El máximo es ${MAX_MARGIN} %; se calcula con ese valor.` : 'Porcentaje del precio de venta que te queda como ganancia.'} />
                    <Field label="Redondear precio a" value={form.rounding} onChange={(v) => update('rounding', v)} prefix="$" suffix="COP" hint="Ej. 100, 500 o 1.000. Usa 0 para no redondear." />
                    <Field wide label="Precio que piensas cobrar (opcional)" value={form.targetPrice} onChange={(v) => update('targetPrice', v)} prefix="$" suffix="COP / pieza" hint="Compara tu precio real con el sugerido y el margen esperado." />
                  </div>
                </SectionCard>
              </div>

              <aside className="summary-column">
                <div className="summary-sticky">
                  <section className="result-card">
                    <div className="result-top"><span className="result-label"><Sparkles size={14} /> RESUMEN DE COTIZACIÓN</span><span className="result-chip">EN VIVO</span></div>
                    <div className="cost-label">Costo total por pieza</div>
                    <div className="cost-value">{money(result.unitCost)}</div>
                    <div className="cost-sub">Costo del proyecto · {result.quantity} {result.quantity === 1 ? 'pieza' : 'piezas'}: <strong>{money(result.projectCost)}</strong></div>
                    <div className="result-divider" />
                    <div className="price-row"><div><span>Precio sugerido por pieza</span><strong>{money(result.suggestedUnitPrice)}</strong></div><div className="price-icon"><TrendingUp size={19} /></div></div>
                    <div className="price-row price-row-soft"><div><span>Precio a cobrar por pieza</span><strong>{money(result.chargedUnitPrice)}</strong></div><span className="soft-caption">{result.hasTargetPrice ? 'Tu precio' : 'Sugerido'}</span></div>
                    <div className="result-divider" />
                    <div className="profit-grid"><div><span>Ganancia por pieza</span><strong className={result.unitProfit < 0 ? 'negative' : ''}>{money(result.unitProfit)}</strong></div><div><span>Margen efectivo</span><strong>{fixed(result.effectiveMargin, 1)}%</strong></div></div>
                    <div className="status-callout"><div className={`status-icon ${status.kind}`}><StatusIcon size={17} /></div><div><strong>{status.label}</strong><p>{status.detail}</p></div></div>
                    <button className="btn btn-primary btn-full" onClick={saveQuote}><Save size={16} /> Guardar esta cotización</button>
                    <button className="btn btn-outline btn-full" onClick={printQuote}><FileText size={16} /> Imprimir / guardar PDF</button>
                  </section>

                  <section className="panel breakdown-panel">
                    <div className="breakdown-head"><h3>Desglose por pieza</h3><span>CO$</span></div>
                    <BreakdownRow label="Material + desperdicio" value={result.materialCost} icon={Package} />
                    <BreakdownRow label={`Energía · ${fixed(result.energyKwhPiece, 3)} kWh`} value={result.energyCost} icon={Zap} />
                    <BreakdownRow label="Mano de obra" value={result.laborCost} icon={Clock3} />
                    <BreakdownRow label="Uso de máquina" value={result.machineCost} icon={Cpu} />
                    <BreakdownRow label="Diseño / modelado" value={result.designShare} icon={Layers3} />
                    <BreakdownRow label="Otros + empaque" value={result.extrasPiece + result.packagingPiece} icon={Package} />
                    <BreakdownRow label={`Indirectos · ${number(form.overheadPct)}%`} value={result.overheadCost} icon={Activity} />
                    <div className="breakdown-total"><span>Costo total unitario</span><strong>{money(result.unitCost)}</strong></div>
                  </section>

                  <section className="panel project-panel">
                    <div className="project-panel-head"><div><small>RESUMEN DEL PEDIDO</small><h3>{result.quantity} {result.quantity === 1 ? 'unidad' : 'unidades'}</h3></div><div className="project-icon"><Archive size={18} /></div></div>
                    <div className="project-line"><span>Venta total estimada</span><strong>{money(result.projectRevenue)}</strong></div>
                    <div className="project-line"><span>Ganancia total estimada</span><strong className={result.projectProfit < 0 ? 'negative' : 'positive'}>{money(result.projectProfit)}</strong></div>
                  </section>
                  <p className="privacy-note"><ShieldCheck size={14} /> Solo las cotizaciones que guardas se copian a la nube, protegidas por tu código.</p>
                </div>
              </aside>
            </div>
            <div className="bottom-note"><Lightbulb size={16} /><span><strong>Consejo:</strong> usa los gramos y el tiempo del laminador; después de algunas impresiones, mide el consumo real con un vatímetro y ajusta el perfil de energía.</span></div>
          </>
        ) : (
          <div className="history-view">
            <div className="page-intro"><div><div className="eyebrow"><History size={13} /> REGISTRO DE TRABAJOS</div><h1>Historial de <span>cotizaciones.</span></h1><p>Consulta, recupera o exporta los cálculos guardados.</p></div><div className="intro-actions"><button className="btn btn-ghost" onClick={exportQuotes} disabled={!quotes.length}><Download size={16} /> Exportar CSV</button><button className="btn btn-primary" onClick={() => setTab('calculator')}><Plus size={16} /> Nueva cotización</button></div></div>
            <SyncPanel code={code} connect={connect} syncState={syncState} syncNow={syncNow} notify={notify} />
            {quotes.length ? (
              <div className="history-list">{quotes.map((quote) => <article className="history-card panel" key={quote.id}><div className="history-card-main"><div className="history-thumb"><Printer size={22} /></div><div><h3>{quote.name}</h3><p>{quote.material} · {quote.result.quantity} {quote.result.quantity === 1 ? 'pieza' : 'piezas'} · {new Date(quote.createdAt).toLocaleString('es-CO')}</p></div></div><div className="history-metric"><span>Costo unitario</span><strong>{money(quote.result.unitCost)}</strong></div><div className="history-metric"><span>Precio sugerido</span><strong>{money(quote.result.suggestedUnitPrice)}</strong></div><div className="history-metric history-profit"><span>Ganancia proyecto</span><strong className={quote.result.projectProfit < 0 ? 'negative' : 'positive'}>{money(quote.result.projectProfit)}</strong></div><div className="history-actions"><button className="icon-button" title="Cargar cotización" aria-label="Cargar cotización" onClick={() => loadQuote(quote)}><ArrowDownToLine size={17} /></button><button className="icon-button danger-hover" title="Eliminar" aria-label="Eliminar cotización" onClick={() => deleteQuote(quote.id)}><Trash2 size={17} /></button></div></article>)}</div>
            ) : (
              <div className="empty-state panel"><div className="empty-icon"><Archive size={26} /></div><h3>Aún no tienes cotizaciones guardadas</h3><p>Cuando calcules una pieza, pulsa “Guardar cotización” para verla en este historial.</p><button className="btn btn-primary" onClick={() => setTab('calculator')}><Calculator size={16} /> Abrir cotizador</button></div>
            )}
          </div>
        )}
        <footer className="app-footer"><span>PrintCost 3D <b>·</b> Cotizador de impresión 3D</span><span>Hecho para calcular mejor, producir con margen.</span></footer>
      </main>
      <nav className="mobile-nav">
        <button className={tab === 'calculator' ? 'active' : ''} onClick={() => setTab('calculator')}><Calculator size={20} /> Cotizador</button>
        <div><small>Precio por pieza</small><strong>{money(result.chargedUnitPrice)}</strong></div>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}><History size={20} /> Historial ({quotes.length})</button>
      </nav>
      <PrintSheet form={form} result={result} />
      {toast && <div className="toast" role="status"><Check size={16} /> {toast}</div>}
    </div>
  );
}

// Hoja para el cliente: no muestra costos internos ni ganancia.
function PrintSheet({ form, result }) {
  return (
    <section className="print-sheet">
      <h1>Cotización</h1>
      <p>Fecha: {new Date().toLocaleDateString('es-CO')}{form.clientName.trim() && <> · Cliente: <strong>{form.clientName}</strong></>}</p>
      <table>
        <thead><tr><th>Descripción</th><th>Material</th><th>Cantidad</th><th>Precio unitario</th><th>Total</th></tr></thead>
        <tbody><tr><td>{form.projectName.trim() || 'Pieza impresa en 3D'}</td><td>{form.material}</td><td>{result.quantity}</td><td>{money(result.chargedUnitPrice)}</td><td>{money(result.projectRevenue)}</td></tr></tbody>
      </table>
      <p className="print-total">Total: <strong>{money(result.projectRevenue)}</strong></p>
    </section>
  );
}

function SyncPanel({ code, connect, syncState, syncNow, notify }) {
  const [visible, setVisible] = useState(false);
  const [input, setInput] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); notify('Código copiado.'); }
    catch { setVisible(true); notify('Copia el código manualmente.'); }
  };
  const submit = (event) => {
    event.preventDefault();
    if (connect(input)) { setInput(''); notify('Código conectado.'); }
    else notify('Ese código no es válido.');
  };
  return (
    <section className="panel sync-panel">
      <div>
        <h3>Tu código de acceso · {SYNC_LABEL[syncState]}</h3>
        <p>Úsalo para ver este historial en otro dispositivo. Guárdalo: quien lo tenga ve tus cotizaciones, y sin él no se pueden recuperar.</p>
        <code>{visible ? code : '••••-••••-••••-••••'}</code>
        <div className="sync-actions">
          <button className="btn btn-ghost" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</button>
          <button className="btn btn-ghost" onClick={copy}>Copiar</button>
          <button className="btn btn-ghost" onClick={syncNow}>Sincronizar</button>
        </div>
      </div>
      <form onSubmit={submit}>
        <Field label="¿Ya tienes un código de otro dispositivo?" type="text" value={input} onChange={setInput} placeholder="Pega el código aquí" hint="Las cotizaciones de este dispositivo se suman a ese historial." />
        <button className="btn btn-primary" disabled={!input.trim()}>Conectar</button>
      </form>
    </section>
  );
}

function BreakdownRow({ label, value, icon: Icon }) {
  return <div className="breakdown-row"><span><Icon size={14} /> {label}</span><strong>{money(value)}</strong></div>;
}

export default App;
