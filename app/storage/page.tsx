import type { Metadata } from "next"; import { AppShell } from "@/components/layout/app-shell"; import { StorageManagement } from "@/components/storage/storage-management";
export const metadata: Metadata = { title: "Storage management" }; export default function StoragePage() { return <AppShell eyebrow="Local tools" title="Storage management"><StorageManagement /></AppShell>; }
