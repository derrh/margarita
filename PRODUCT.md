# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Derrick is exploring Jev's API and near-realtime UI generation.

## Product Purpose

Margherita accepts any JSON value and builds a UI recursively from the root. Each node owns one path into the input and decides its component and whether its immediate children get nodes of their own. The interface renders as the tree grows.

## Capabilities and Constraints

Use the existing TanStack Start and Cloudflare foundation. Begin with a small shadcn component subset. Keep original data addressable by path and preserve exact values. Show the decisions and inherited context so the experiment can be inspected. API credentials stay on the server.

## Brand Commitments

The user delegated implementation choices and requested shadcn components. This is a small working experiment, not a branding exercise.
