# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Static HTML+JS calculator combining Greek income tax, mortgage costs, and emergency fund calculations. No build system — open `index.html` directly in a browser.

## Architecture

Single-page tool (plain HTML/CSS/JS, no frameworks). Core domains:
- **Greek income tax** — progressive bracket calculation
- **Mortgage costs** — monthly payment, total interest
- **Emergency fund** — target amount vs savings rate

UI uses number inputs for hard values and sliders for scenario exploration.
