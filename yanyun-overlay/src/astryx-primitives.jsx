import React from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
// Ordinary controls use the exact same Astryx Button as yanyun.app.
// Rich, two-line navigational rows are composed explicitly, as on the web.
export function Action({children,className='',disabled, ...props}){
  const parts=React.Children.toArray(children);
  if(parts.some(p=>typeof p!=='string'&&typeof p!=='number')){
    return <button {...props} disabled={disabled} className={className}>{children}</button>;
  }
  const text=parts.join(''), names=className.split(/\s+/);
  const primary=names.includes('primary'), subtle=names.includes('subtle'), icon=names.includes('icon');
  if(props['aria-pressed']!==undefined || props['aria-current']!==undefined) {
    // These small options and compound rows carry pressed/current semantics.
    // Use the theme-aware custom style rather than overriding the DS toggle role.
    return <button {...props} className={className} disabled={disabled}>{children}</button>;
  }
  const label=props['aria-label']||text||props.title||'操作';
  return <Button {...props} label={label} isDisabled={!!disabled} disabled={!!disabled}
    variant={primary?'primary':subtle||icon?'ghost':'secondary'}
    size={primary?'lg':'sm'} className={['ui-action',...names.filter(n=>n&&!['primary','subtle','icon'].includes(n)),primary?'ui-primary':'',icon?'ui-icon':''].filter(Boolean).join(' ')}
    >{text}</Button>;
}
export function Surface({children,className='',...props}){
  return <Card {...props} className={'ui-surface '+className} padding={0}>{children}</Card>;
}
