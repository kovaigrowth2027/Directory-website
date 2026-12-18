import{c as s,j as t,ab as d}from"./index-CUpKoj-Y.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=[["rect",{width:"7",height:"9",x:"3",y:"3",rx:"1",key:"10lvy0"}],["rect",{width:"7",height:"5",x:"14",y:"3",rx:"1",key:"16une8"}],["rect",{width:"7",height:"9",x:"14",y:"12",rx:"1",key:"1hutg5"}],["rect",{width:"7",height:"5",x:"3",y:"16",rx:"1",key:"ldoo1y"}]],l=s("LayoutDashboard",y);function x({isOpen:o,onClose:e,onConfirm:r,title:n="Confirm Action",message:i="Are you sure you want to proceed?",confirmLabel:a="Confirm",confirmVariant:c="btn-primary"}){return t.jsxs(d,{isOpen:o,onClose:e,title:n,maxWidth:440,children:[t.jsx("p",{style:{marginBottom:"1.5rem",color:"var(--color-text-secondary)"},children:i}),t.jsxs("div",{style:{display:"flex",justifyContent:"flex-end",gap:"0.75rem"},children:[t.jsx("button",{type:"button",className:"btn btn-outline",onClick:e,children:"Cancel"}),t.jsx("button",{type:"button",className:`btn ${c}`,onClick:()=>{r(),e()},children:a})]})]})}export{x as C,l as L};
