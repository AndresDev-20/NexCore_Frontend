import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { Input } from './Input';

/**
 * Campo de contraseña con botón para mostrar/ocultar y aviso de Bloq Mayús.
 * Acepta las mismas props que Input (incluido {...register('campo')}).
 */
export function PasswordInput({ hint, onKeyUp, onBlur, ...props }) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const handleKeyUp = (event) => {
    setCapsLock(event.getModifierState?.('CapsLock') ?? false);
    onKeyUp?.(event);
  };

  const handleBlur = (event) => {
    setCapsLock(false);
    onBlur?.(event);
  };

  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      icon={LockKeyhole}
      hint={capsLock ? 'Bloq Mayús está activado' : hint}
      onKeyUp={handleKeyUp}
      onBlur={handleBlur}
      action={
        <button
          type="button"
          className="field__action-button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          tabIndex={-1}
        >
          {visible ? <EyeOff key="off" aria-hidden="true" /> : <Eye key="on" aria-hidden="true" />}
        </button>
      }
    />
  );
}
