import React, { useEffect, useState } from "react";
import { resolveItemVisual } from "../lib/itemVisuals.js";
import { IconCamera } from "./Icons.jsx";

function FoodIllustration({ visualKey }) {
  switch (visualKey) {
    case "banana":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M18 10c1 2 1 4 0 6-4 8-3 17 5 22 6 3 13 2 17-2-2 1-5 1-8 0-8-3-11-11-9-19 .5-2 1-4 .5-6-.6-1.4-4-2-5.5-1z" fill="#FACC15" stroke="#A16207" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M23 13c1.5 2 2 5 1 8-2 7 1 13 7 16 3 1.4 6 1.2 8.5 0-3-2.2-6-6-7.5-11-1.3-4.3-1-9.2-3.5-13-.8-1.2-3.8-1.6-5.5 0z" fill="#FDE047" stroke="#A16207" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M19 10l4 2.5" stroke="#713F12" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="39.5" cy="36" r="1.4" fill="#713F12" />
        </svg>
      );
    case "frozen_berries":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="19" cy="28" r="7" fill="#6366F1" stroke="#312E81" strokeWidth="1.7" />
          <circle cx="30" cy="29" r="7" fill="#BE123C" stroke="#881337" strokeWidth="1.7" />
          <circle cx="24" cy="20" r="6.8" fill="#4F46E5" stroke="#312E81" strokeWidth="1.7" />
          <circle cx="22" cy="18" r="1.7" fill="#C7D2FE" />
          <circle cx="17" cy="26" r="1.6" fill="#C7D2FE" />
          <circle cx="28" cy="27" r="1.6" fill="#FECDD3" />
          <path d="M35 11v7M31.5 14.5h7M32.6 12.1l4.8 4.8M37.4 12.1l-4.8 4.8" stroke="#0284C7" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case "berry":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 16c-7 0-11 5.5-9.5 12.5 1.2 5.7 6 10.5 9.5 10.5s8.3-4.8 9.5-10.5C35 21.5 31 16 24 16z" fill="#E11D48" stroke="#881337" strokeWidth="1.8" />
          <path d="M18 17c2.5-3.2 9.5-3.2 12 0-2.5 1.5-4.3.7-6-1.2-1.7 1.9-3.5 2.7-6 1.2z" fill="#16A34A" stroke="#14532D" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M24 11v4" stroke="#14532D" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20.5" cy="24" r="1.1" fill="#FDE68A" />
          <circle cx="27.5" cy="24" r="1.1" fill="#FDE68A" />
          <circle cx="24" cy="29" r="1.1" fill="#FDE68A" />
          <circle cx="20" cy="31" r="1" fill="#FDE68A" />
          <circle cx="28" cy="31" r="1" fill="#FDE68A" />
        </svg>
      );
    case "avocado":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 9c-5.5 0-9.5 8-11 16-1.3 7 3.2 14 11 14s12.3-7 11-14c-1.5-8-5.5-16-11-16z" fill="#3F6212" stroke="#1A2E05" strokeWidth="1.8" />
          <path d="M24 12.5c-4 0-7.2 6.5-8.4 13-1 5.3 2.5 10.5 8.4 10.5s9.4-5.2 8.4-10.5c-1.2-6.5-4.4-13-8.4-13z" fill="#BEF264" />
          <circle cx="24" cy="28.5" r="5.3" fill="#92400E" stroke="#451A03" strokeWidth="1.6" />
          <circle cx="22.3" cy="26.8" r="1.4" fill="#D97706" opacity="0.7" />
        </svg>
      );
    case "citrus":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="26" r="12" fill="#FB923C" stroke="#9A3412" strokeWidth="1.8" />
          <circle cx="24" cy="26" r="8.2" fill="#FDE68A" stroke="#F97316" strokeWidth="1.2" />
          <path d="M24 18v16M16 26h16M18.3 20.3l11.4 11.4M29.7 20.3L18.3 31.7" stroke="#F97316" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M24 14c1.5-3.5 5-4.5 7.5-3-1.2 3-4 4.5-7.5 3z" fill="#16A34A" stroke="#14532D" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case "apple":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 17c-2.8-2.2-9-1.8-10.5 5.2-1.4 6.5 2.4 15.8 7.5 15.8 1.5 0 2.1-.9 3-.9s1.5.9 3 .9c5.1 0 8.9-9.3 7.5-15.8C33 15.2 26.8 14.8 24 17z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.8" />
          <path d="M24 16.5c0-3 1.2-5 3-6" stroke="#78350F" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M25.5 13c2.5-2.5 5.8-2 7 .5-2.4 1.6-5.2 1.5-7-.5z" fill="#22C55E" stroke="#14532D" strokeWidth="1.4" />
          <path d="M18 22.5c-.5 2.5 0 4.5 1 6" stroke="#FCA5A5" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "leafy":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 38c-9-1-13-7.5-11.5-16.5C14 14 21 11 24 11s10 3 11.5 10.5C37 30.5 33 37 24 38z" fill="#4ADE80" stroke="#166534" strokeWidth="1.8" />
          <path d="M24 14v24" stroke="#166534" strokeWidth="2" strokeLinecap="round" />
          <path d="M24 22l-5.5-4M24 26l6-4M24 29l-6 4M24 32l5.5 3" stroke="#166534" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "veggie":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M15 35c1-7 7-18 14-22 3-1.8 6.8 1.8 5 5-4 7-12 15-17.5 18.5-1.1.7-1.7-.3-1.5-1.5z" fill="#F97316" stroke="#9A3412" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M23 23l3.5 3.5M19 29l3 2.5" stroke="#FED7AA" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M31.5 14c.8-3.5 3.5-5 5.5-4-1 2.8-2.8 4.4-5.5 4zM33 15.5c3.2-.5 5.5 1.2 5.5 3.5-2.8 0-4.8-1.2-5.5-3.5z" fill="#22C55E" stroke="#166534" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case "bread":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M10 27c0-6.5 6.2-11.5 14-11.5S38 20.5 38 27c0 4.5-3 7.5-7 7.5H17c-4 0-7-3-7-7.5z" fill="#E3A857" stroke="#854D0E" strokeWidth="1.8" />
          <path d="M13 28c1-4.8 5.4-8.5 11-8.5s10 3.7 11 8.5" fill="#F3C98B" opacity="0.55" />
          <path d="M17.5 21.5l3 4.5M23.5 20l2.8 5.2M29.5 21.5l2.5 4.5" stroke="#854D0E" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "sweet_bakery":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M14 25h20l-2.5 12h-15L14 25z" fill="#F3C98B" stroke="#92400E" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M13 25c0-5 4.8-9 11-9s11 4 11 9H13z" fill="#F472B6" stroke="#9D174D" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="24" cy="14" r="2.6" fill="#E11D48" stroke="#881337" strokeWidth="1.5" />
          <circle cx="19" cy="21" r="1.1" fill="#FEF08A" />
          <circle cx="28" cy="20.5" r="1.1" fill="#BFDBFE" />
          <path d="M20 28v6M24 28v6M28 28v6" stroke="#B45309" strokeWidth="1.2" opacity="0.55" />
        </svg>
      );
    case "egg":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="19" cy="26" rx="7.5" ry="10.2" transform="rotate(-12 19 26)" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.7" />
          <ellipse cx="29" cy="25" rx="7.8" ry="10.5" transform="rotate(10 29 25)" fill="#FDE7C3" stroke="#92400E" strokeWidth="1.8" />
          <path d="M27.5 19c1.5 1 2.2 2.8 2.2 4.6" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case "milk":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M18 11h12l2.5 6.5V37a2 2 0 0 1-2 2H17.5a2 2 0 0 1-2-2V17.5L18 11z" fill="#FFFFFF" stroke="#1E40AF" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M15.5 17.5h17" stroke="#1E40AF" strokeWidth="1.7" />
          <path d="M16.5 23h15v10h-15z" fill="#DBEAFE" />
          <path d="M20.5 28c1.5-2.5 5.5-2.5 7 0" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <rect x="20" y="9" width="8" height="3" rx="1.2" fill="#3B82F6" stroke="#1E40AF" strokeWidth="1.4" />
        </svg>
      );
    case "yogurt":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M14 21h20l-2.8 16a2 2 0 0 1-2 1.6H18.8a2 2 0 0 1-2-1.6L14 21z" fill="#FFFFFF" stroke="#3730A3" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="12" y="17" width="24" height="4.5" rx="2" fill="#93C5FD" stroke="#1E40AF" strokeWidth="1.6" />
          <circle cx="24" cy="29.5" r="4" fill="#DBEAFE" />
          <path d="M28 11l-3.5 6" stroke="#64748B" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case "cheese":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M10 34V22l22-8 6 8v12a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2z" fill="#FACC15" stroke="#A16207" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 22h28" stroke="#A16207" strokeWidth="1.6" />
          <circle cx="17" cy="29" r="2.7" fill="#EAB308" stroke="#A16207" strokeWidth="1.1" />
          <circle cx="27" cy="30.5" r="2" fill="#EAB308" stroke="#A16207" strokeWidth="1.1" />
          <circle cx="32.5" cy="26.5" r="1.6" fill="#EAB308" stroke="#A16207" strokeWidth="1.1" />
        </svg>
      );
    case "fish":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M35 24l6-6v12l-6-6z" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M9 24c4.5-7 13-9 20-5.5 3 1.5 5 3.5 6.5 5.5-1.5 2-3.5 4-6.5 5.5C22 33 13.5 31 9 24z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="16.5" cy="23" r="1.6" fill="#0C4A6E" />
          <path d="M22 20.5c1.5 2.2 1.5 4.8 0 7" stroke="#0369A1" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "chicken":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M29 14c-6-1-12 4.2-13.5 10.5-.9 3.8.5 7 3.5 8.5 4.5 2.3 11-.8 14.5-5.5C37 22.8 36 15.2 29 14z" fill="#FDBA74" stroke="#9A3412" strokeWidth="1.8" />
          <path d="M18.5 31.5l-5.5 5.5" stroke="#9A3412" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M18.5 31.5l-5.5 5.5" stroke="#FFF7ED" strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="12" cy="36" r="2.2" fill="#FFF7ED" stroke="#9A3412" strokeWidth="1.4" />
          <circle cx="14" cy="38" r="2.2" fill="#FFF7ED" stroke="#9A3412" strokeWidth="1.4" />
          <path d="M23 19.5c2.2-1.5 4.8-1.5 6.5-.2" stroke="#FFF7ED" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case "beef":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M11 26c0-7.5 6.5-12.5 15.5-12.5 6.5 0 11 4.2 10.5 10.5-.4 4.5-3.2 7.5-7 9.2-3 1.3-5.2 2.8-9.5 2.8-5.8 0-9.5-3.8-9.5-10z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.8" />
          <path d="M15 25c0-4.8 4.4-8.2 11.2-8.2 4.2 0 7 2.4 6.8 6.5-.3 3.2-2.2 5-5.2 6.2-2.5 1-4.3 2.2-7.3 2.2-3.7 0-5.5-2.6-5.5-6.7z" fill="#FCA5A5" opacity="0.5" />
          <circle cx="29" cy="22" r="3" fill="#FFFBEB" stroke="#7F1D1D" strokeWidth="1.3" />
          <path d="M16 26c3-1.2 5.2-.5 7.5 1" stroke="#FEE2E2" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "chips":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M14 14h20l-2 23H16l-2-23z" fill="#FDBA74" stroke="#9A3412" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12.5 14l2-3h19l2 3" fill="#F97316" stroke="#9A3412" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M18.5 29l5.5-9.5L29.5 29h-11z" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="22.5" cy="25.5" r="0.9" fill="#B45309" />
          <circle cx="25.5" cy="26.5" r="0.9" fill="#B45309" />
        </svg>
      );
    case "cereal":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="13" y="10" width="22" height="28" rx="3" fill="#FDE68A" stroke="#92400E" strokeWidth="1.8" />
          <rect x="13" y="10" width="22" height="7" rx="2" fill="#D97706" stroke="#92400E" strokeWidth="1.6" />
          <path d="M17.5 26.5h13a6.5 6.5 0 0 1-13 0z" fill="#FFFFFF" stroke="#92400E" strokeWidth="1.5" />
          <circle cx="21" cy="24.5" r="1.5" fill="#B45309" />
          <circle cx="24.5" cy="23.5" r="1.5" fill="#EA580C" />
          <circle cx="27.5" cy="24.5" r="1.5" fill="#D97706" />
        </svg>
      );
    case "beans":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="15" y="13" width="18" height="24" rx="2.5" fill="#E7E5E4" stroke="#57534E" strokeWidth="1.8" />
          <ellipse cx="24" cy="13" rx="9" ry="2.8" fill="#D6D3D1" stroke="#57534E" strokeWidth="1.6" />
          <rect x="15" y="19" width="18" height="12" fill="#B45309" opacity="0.9" />
          <ellipse cx="21.5" cy="25" rx="2.6" ry="3.3" transform="rotate(-18 21.5 25)" fill="#292524" />
          <ellipse cx="26.5" cy="25" rx="2.6" ry="3.3" transform="rotate(18 26.5 25)" fill="#44403C" />
        </svg>
      );
    case "pasta":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M12 24h24a12 12 0 0 1-24 0z" fill="#FFFFFF" stroke="#854D0E" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M15 24c2-6 16-6 18 0" fill="#FDE047" stroke="#A16207" strokeWidth="1.7" />
          <path d="M17 21c3-3 11-3 14 0" stroke="#B45309" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M18 11l6 10M29 10l-4 11" stroke="#CA8A04" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case "oil":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="21" y="9" width="6" height="6" rx="1" fill="#78350F" />
          <path d="M20.5 15h7l4 8v13a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V23l4-8z" fill="#D9F99D" stroke="#3F6212" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="17" y="25" width="14" height="8" fill="#FFFFFF" opacity="0.85" />
          <circle cx="24" cy="29" r="2.2" fill="#84CC16" />
        </svg>
      );
    case "coffee":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M13 21h18v11a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6V21z" fill="#7C4D33" stroke="#451A03" strokeWidth="1.8" />
          <path d="M31 23h2.5a3.5 3.5 0 0 1 0 7H31" fill="none" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 16c0-2 1.8-2.8 1.8-4.8M24 16c0-2 1.8-2.8 1.8-4.8" fill="none" stroke="#9A6B4C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M15 26h14" stroke="#C49A7A" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case "drink":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="20" y="9" width="8" height="4" rx="1.2" fill="#0284C7" stroke="#075985" strokeWidth="1.4" />
          <path d="M18 13h12l2 5v18a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V18l2-5z" fill="#BAE6FD" stroke="#0369A1" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="16.5" y="23" width="15" height="8" fill="#0EA5E9" opacity="0.8" />
          <path d="M21 27c2-1.8 4-1.8 6 0" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "frozen":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 10v28M10 24h28M14 14l20 20M34 14L14 34" stroke="#0891B2" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20.5 13.5L24 17l3.5-3.5M20.5 34.5L24 31l3.5 3.5M13.5 20.5L17 24l-3.5 3.5M34.5 20.5L31 24l3.5 3.5" fill="none" stroke="#0E7490" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="3.4" fill="#CFFAFE" stroke="#0E7490" strokeWidth="1.6" />
        </svg>
      );
    case "pizza":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 11l13 24c-8.5 3-17.5 3-26 0L24 11z" fill="#FACC15" stroke="#B45309" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M11 35c8.5 3 17.5 3 26 0" fill="none" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="23" r="2.4" fill="#DC2626" />
          <circle cx="20" cy="30" r="2.2" fill="#DC2626" />
          <circle cx="28" cy="29" r="2.2" fill="#DC2626" />
        </svg>
      );
    case "paper":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="14" y="13" width="20" height="23" rx="3" fill="#FFFFFF" stroke="#5B21B6" strokeWidth="1.8" />
          <ellipse cx="24" cy="14" rx="10" ry="3.5" fill="#EDE9FE" stroke="#5B21B6" strokeWidth="1.7" />
          <ellipse cx="24" cy="14" rx="3.4" ry="1.4" fill="#A78BFA" />
          <path d="M27 23h7v10h-7a3 3 0 0 1 0-10z" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="1.4" />
        </svg>
      );
    case "cleaning":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M21 12h8l2 3h-6v3" fill="none" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 19h10l3 6v12a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2V25l3-6z" fill="#A5B4FC" stroke="#3730A3" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="18" y="27" width="10" height="7" rx="1.5" fill="#FFFFFF" opacity="0.85" />
          <circle cx="33" cy="18" r="1.8" fill="#60A5FA" />
          <circle cx="36" cy="22" r="1.3" fill="#93C5FD" />
        </svg>
      );
    case "seasonal":
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 10l3.8 8.2L36 22l-8.2 3.8L24 34l-3.8-8.2L12 22l8.2-3.8L24 10z" fill="#F472B6" stroke="#9D174D" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="34" cy="13" r="2" fill="#FACC15" stroke="#A16207" strokeWidth="1" />
          <circle cx="14" cy="34" r="1.6" fill="#F472B6" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M14 19h20l-2 18a2 2 0 0 1-2 1.8H18a2 2 0 0 1-2-1.8L14 19z" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M18.5 19a5.5 5.5 0 0 1 11 0" fill="none" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <path d="M20 27.5l2.8 2.8 5.2-5.6" fill="none" stroke="#135E49" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function ItemThumbnail({
  item,
  src,
  alt,
  size = "md", // "sm" (36px) | "md" (44px) | "lg" (72px)
  showPhotoBadge = false,
  onPhotoTap = null,
  className = "",
}) {
  const imageUrl = src !== undefined ? src : item?.image_url;
  const label = alt !== undefined ? alt : item?.name || "Grocery item";
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Reset image error/loaded states whenever the URL changes
  useEffect(() => {
    setBroken(false);
    setLoaded(false);
  }, [imageUrl]);

  const visual = resolveItemVisual(item || label);
  const hasRealPhoto = Boolean(imageUrl && !broken);
  const sizeClass = `item-thumbnail-box size-${size}`;

  const inner = (
    <>
      {hasRealPhoto ? (
        <img
          src={imageUrl}
          alt={label}
          className={`item-thumb-img ${loaded ? "is-loaded" : ""}`}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
        />
      ) : (
        <FoodIllustration visualKey={visual.key} />
      )}
      {showPhotoBadge && !hasRealPhoto && (
        <span className="thumb-camera-badge" aria-hidden="true">
          <IconCamera size={size === "lg" ? 13 : 10} />
        </span>
      )}
    </>
  );

  const style = hasRealPhoto
    ? undefined
    : {
        backgroundColor: visual.bg,
        borderColor: visual.border,
      };

  if (onPhotoTap) {
    return (
      <button
        type="button"
        className={`${sizeClass} is-interactive ${hasRealPhoto ? "has-photo" : "is-illustrated"} ${className}`.trim()}
        style={style}
        onClick={(e) => {
          e.stopPropagation();
          onPhotoTap(item);
        }}
        aria-label={hasRealPhoto ? `Change photo for ${label}` : `Add photo for ${label}`}
        title={hasRealPhoto ? "Change photo" : "Add photo"}
        data-visual={visual.key}
        data-thumb-mode={hasRealPhoto ? "photo" : "illustration"}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      className={`${sizeClass} ${hasRealPhoto ? "has-photo" : "is-illustrated"} ${className}`.trim()}
      style={style}
      data-visual={visual.key}
      data-thumb-mode={hasRealPhoto ? "photo" : "illustration"}
    >
      {inner}
    </span>
  );
}
