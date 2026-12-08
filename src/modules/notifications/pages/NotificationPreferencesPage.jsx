import { ArrowLeft, BellOff, Inbox, Mail, RotateCcw, Send } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNotificationPreferences, saveNotificationPreferences, sendTestEmail } from '../../../api/notifications.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { SaveBar } from '../../../components/SaveBar/SaveBar';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useToast } from '../../../hooks/useToast';
import { useUnsavedChangesPrompt } from '../../../hooks/useUnsavedChangesPrompt';
import { errorMessage } from '../../../utils/errors';
import { notificationType } from '../notification-labels';
import '../Notifications.css';

const FORM_ID = 'notification-preferences';

/** { type: { inApp, email } } a partir de la respuesta del servidor. */
const valuesOf = (types) => Object.fromEntries(types.map((t) => [t.type, { inApp: t.inApp, email: t.email }]));

/** Tipos agrupados en el orden del catálogo. */
function groupsOf(types) {
  const groups = [];
  for (const type of types) {
    let group = groups.find((g) => g.key === type.group);
    if (!group) {
      group = { key: type.group, label: type.groupLabel, types: [] };
      groups.push(group);
    }
    group.types.push(type);
  }
  return groups;
}

/**
 * Preferencias de avisos (Fase 29, tarea 29.4): por cada tipo que el usuario
 * puede recibir, si llega a la bandeja, por correo, por ambos o por ninguno.
 * Se guardan solo los tipos que cambiaron.
 */
export function NotificationPreferencesPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getNotificationPreferences()
      .then((result) => {
        if (!active) return;
        setData(result);
        setValues(valuesOf(result.types));
      })
      .catch((error) => active && setLoadError(error));
    return () => {
      active = false;
    };
  }, [attempt]);

  const load = () => {
    setLoadError(null);
    setAttempt((n) => n + 1);
  };

  const saved = useMemo(() => (data ? valuesOf(data.types) : {}), [data]);
  const changes = useMemo(
    () =>
      Object.entries(values)
        .filter(([type, v]) => saved[type] && (saved[type].inApp !== v.inApp || saved[type].email !== v.email))
        .map(([type, v]) => ({ type, ...v })),
    [values, saved]
  );
  const dirty = changes.length > 0;
  const prompt = useUnsavedChangesPrompt(dirty && !saving);
  const groups = useMemo(() => (data ? groupsOf(data.types) : []), [data]);
  const isDefault = data ? data.types.every((t) => values[t.type]?.inApp === t.defaults.inApp && values[t.type]?.email === t.defaults.email) : true;

  const set = (type, channel, checked) => setValues((current) => ({ ...current, [type]: { ...current[type], [channel]: checked } }));

  const restoreDefaults = () => setValues(Object.fromEntries(data.types.map((t) => [t.type, { ...t.defaults }])));

  const submit = async (event) => {
    event.preventDefault();
    if (!dirty) return;
    setSaving(true);
    try {
      const result = await saveNotificationPreferences(changes);
      setData(result);
      setValues(valuesOf(result.types));
      toast.success(changes.length === 1 ? 'Guardaste el cambio en tus avisos.' : `Guardaste ${changes.length} cambios en tus avisos.`);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudieron guardar tus preferencias' });
    } finally {
      setSaving(false);
    }
  };

  const testEmail = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await sendTestEmail());
    } catch (error) {
      setTestResult({ status: 'error', error: errorMessage(error) });
    } finally {
      setTesting(false);
    }
  };

  if (loadError) {
    return (
      <div className="ntf-prefs">
        <Alert tone="danger" title="No se pudieron cargar tus preferencias">
          {errorMessage(loadError)}{' '}
          <Button variant="ghost" size="sm" onClick={load}>
            Reintentar
          </Button>
        </Alert>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="ntf-prefs" aria-busy="true">
        <Skeleton height="120px" radius="12px" />
        <Skeleton height="280px" radius="12px" />
      </div>
    );
  }

  const emailReady = data.emailAvailable && Boolean(data.emailAddress);

  return (
    <form id={FORM_ID} className="ntf-prefs" onSubmit={submit}>
      <div className="ntf-page__toolbar">
        <Link to="/notifications" className="ntf-prefs__back">
          <ArrowLeft aria-hidden="true" /> Volver a mis avisos
        </Link>
        <Button variant="ghost" size="sm" icon={RotateCcw} onClick={restoreDefaults} disabled={isDefault}>
          Valores recomendados
        </Button>
      </div>

      <Card title="Correo" subtitle="Para los avisos que activas en la columna «Correo».">
        <div className="ntf-prefs__email">
          {!data.emailAvailable ? (
            <Alert tone="info" title="El correo todavía no está configurado en el servidor">
              Por ahora los avisos llegan solo a tu bandeja. Puedes dejar listas tus preferencias de correo: se usarán cuando se configure.
            </Alert>
          ) : !data.emailAddress ? (
            <Alert tone="warning" title="Tu usuario no tiene correo registrado">
              Pídele a un administrador que lo agregue en Configuración → Usuarios para recibir avisos por correo.
            </Alert>
          ) : (
            <p className="ntf-prefs__address">
              <Mail aria-hidden="true" />
              <span>
                Los avisos por correo llegan a <strong>{data.emailAddress}</strong>
              </span>
            </p>
          )}
          {emailReady && (
            <Button variant="secondary" size="sm" icon={Send} loading={testing} onClick={testEmail}>
              Enviar correo de prueba
            </Button>
          )}
        </div>
        {testResult && (
          <div className="ntf-prefs__test" aria-live="polite">
            {testResult.status === 'sent' && (
              <Alert tone="success" title="Correo de prueba enviado" onClose={() => setTestResult(null)}>
                Revisa tu bandeja de entrada en {testResult.to} (y la carpeta de spam si no aparece en unos minutos).
              </Alert>
            )}
            {testResult.status === 'pending' && (
              <Alert tone="warning" title="El correo no salió; se reintentará" onClose={() => setTestResult(null)}>
                {testResult.error}
              </Alert>
            )}
            {(testResult.status === 'failed' || testResult.status === 'error') && (
              <Alert tone="danger" title="No se pudo enviar el correo de prueba" onClose={() => setTestResult(null)}>
                {testResult.error}
              </Alert>
            )}
          </div>
        )}
      </Card>

      {groups.map((group) => (
        <Card key={group.key} title={group.label} flush>
          <div className="ntf-prefs__head" aria-hidden="true">
            <span />
            <span>
              <Inbox /> Bandeja
            </span>
            <span>
              <Mail /> Correo
            </span>
          </div>
          <ul className="ntf-prefs__list">
            {group.types.map((type) => {
              const value = values[type.type];
              const Icon = notificationType(type.type).icon;
              const off = !value.inApp && !value.email;
              return (
                <li key={type.type} className="ntf-prefs__row">
                  <span className={`ntf-item__icon ntf-item__icon--${notificationType(type.type).tone}`} aria-hidden="true">
                    <Icon />
                  </span>
                  <div className="ntf-prefs__text">
                    <span className="ntf-prefs__label">{type.label}</span>
                    <span className="ntf-prefs__description">{type.description}</span>
                    {off && (
                      <span className="ntf-prefs__off">
                        <BellOff aria-hidden="true" /> No recibirás este aviso
                      </span>
                    )}
                  </div>
                  <span className="ntf-prefs__channel">
                    <span className="ntf-prefs__channel-label">Bandeja</span>
                    <Switch checked={value.inApp} onChange={(checked) => set(type.type, 'inApp', checked)} label={`${type.label}: en la bandeja`} disabled={saving} />
                  </span>
                  <span className="ntf-prefs__channel">
                    <span className="ntf-prefs__channel-label">Correo</span>
                    <Switch checked={value.email} onChange={(checked) => set(type.type, 'email', checked)} label={`${type.label}: por correo`} disabled={saving} />
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}

      <SaveBar
        visible={dirty}
        saving={saving}
        form={FORM_ID}
        onDiscard={() => setValues(saved)}
        message={changes.length === 1 ? 'Tienes 1 cambio sin guardar' : `Tienes ${changes.length} cambios sin guardar`}
      />
      {prompt}
    </form>
  );
}
