import { createElement } from 'react';
import { fileIcon } from '../document-labels';

/** Ícono del tipo de archivo según su extensión. */
export function FileIcon({ extension, ...props }) {
  return createElement(fileIcon(extension), { 'aria-hidden': true, ...props });
}
