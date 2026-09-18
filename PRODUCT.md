# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Derrick is exploring Jev's API and near-realtime UI generation.

## Product Purpose

Margherita accepts a JSON array of records with IDs and builds a UI recursively from the root. Each node decides its component, data bindings, and children. The interface renders as the tree grows.

## Capabilities and Constraints

Use the existing TanStack Start and Cloudflare foundation. Begin with a small shadcn component subset. Keep original data addressable by ID and preserve exact values. Show the decisions and inherited context so the experiment can be inspected. API credentials stay on the server.

## Brand Commitments

The user delegated implementation choices and requested shadcn components. This is a small working experiment, not a branding exercise.
