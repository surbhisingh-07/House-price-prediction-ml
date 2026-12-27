"""
Formatting utilities for Indian Rupees (INR) and property display labels.
"""

from __future__ import annotations


def format_inr(amount_rupees: float) -> str:
    """Format an amount in rupees using Indian numbering system (e.g. ₹1,23,45,678)."""
    neg = amount_rupees < 0
    n = int(round(abs(amount_rupees)))
    s = str(n)
    if len(s) <= 3:
        formatted = s
    else:
        last_three = s[-3:]
        rest = s[:-3]
        groups = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        groups.reverse()
        formatted = ",".join(groups) + "," + last_three
    return f"{'-' if neg else ''}₹{formatted}"


def format_lakhs_short(price_lakhs: float) -> str:
    """Format INR Lakhs into human-readable Lakhs/Crores string."""
    abs_val = abs(price_lakhs)
    sign = "-" if price_lakhs < 0 else ""
    if abs_val >= 100.0:
        return f"{sign}₹{abs_val / 100.0:.2f} Cr"
    return f"{sign}₹{abs_val:.2f} L"
