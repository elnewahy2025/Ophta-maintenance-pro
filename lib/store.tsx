"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type {
  AppState,
  Calibration,
  ClientDevicePayload,
  ComplianceDoc,
  Contract,
  Device,
  Part,
  PMSchedule,
  SessionUser,
  Settings,
  TeamMember,
  Ticket,
  TicketCreatePayload,
  Vendor,
  WorkOrder,
  Client
} from "./types";

type ToastTone = "success" | "info" | "warning" | "error";

type Command = Record<string, unknown> & { type: string };

type StoreValue = {
  state: AppState;
  hydrated: boolean;
  currentUser: SessionUser;
  canWrite: boolean;
  canManage: boolean;
  canAdmin: boolean;
  isClient: boolean;
  toast: { id: number; message: string; tone: ToastTone } | null;
  notify: (message: string, tone?: ToastTone) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  addWorkOrder: (wo: Omit<WorkOrder, "id">) => Promise<string>;
  updateWorkOrder: (id: string, patch: Partial<WorkOrder>) => Promise<string>;
  completeWorkOrder: (id: string, signedBy?: string) => Promise<string>;
  deleteWorkOrder: (id: string) => Promise<string>;
  addDevice: (device: Omit<Device, "id" | "tag"> | ClientDevicePayload) => Promise<string>;
  updateDevice: (id: string, patch: Partial<Device>) => Promise<string>;
  addPM: (pm: Omit<PMSchedule, "id">) => Promise<string>;
  completePM: (id: string) => Promise<string>;
  generatePMWorkOrder: (id: string) => Promise<string>;
  addCalibration: (cal: Omit<Calibration, "id">) => Promise<string>;
  addPart: (part: Omit<Part, "id">) => Promise<string>;
  adjustStock: (id: string, delta: number) => Promise<string>;
  receiveStock: (id: string) => Promise<string>;
  addTicket: (ticket: TicketCreatePayload) => Promise<string>;
  updateTicket: (id: string, patch: Partial<Ticket>) => Promise<string>;
  sendTicketMessage: (
    id: string,
    body: string,
    visibility?: "client" | "internal"
  ) => Promise<string>;
  convertTicket: (id: string) => Promise<string>;
  addCompliance: (doc: Omit<ComplianceDoc, "id">) => Promise<string>;
  updateCompliance: (id: string, patch: Partial<ComplianceDoc>) => Promise<string>;
  addVendor: (vendor: Omit<Vendor, "id">) => Promise<string>;
  updateVendor: (id: string, patch: Partial<Vendor>) => Promise<string>;
  addContract: (contract: Omit<Contract, "id">) => Promise<string>;
  updateContract: (id: string, patch: Partial<Contract>) => Promise<string>;
  addTeamMember: (member: Omit<TeamMember, "id">) => Promise<string>;
  updateTeamMember: (id: string, patch: Partial<TeamMember>) => Promise<string>;
  addClient: (payload: Omit<Client, "id">) => Promise<string>;
  updateClient: (id: string, patch: Partial<Client>) => Promise<string>;
  deleteClient: (id: string) => Promise<string>;
  resetDemo: () => Promise<void>;
  createUser: (payload: {
    name: string;
    email: string;
    role: SessionUser["role"];
    password: string;
    teamMemberId?: string | null;
    clientId?: string | null;
  }) => Promise<string>;
  updateUser: (
    id: string,
    patch: {
      name?: string;
      role?: SessionUser["role"];
      active?: boolean;
      teamMemberId?: string | null;
      clientId?: string | null;
    }
  ) => Promise<string>;
  setUserPassword: (id: string, password: string) => Promise<string>;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({
  children,
  initialState,
  user
}: {
  children: React.ReactNode;
  initialState: AppState;
  user: SessionUser;
}) {
  const [state, setState] = useState<AppState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<StoreValue["toast"]>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSettingsRef = useRef<Partial<Settings>>({});

  useEffect(() => {
    setHydrated(true);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (settingsTimerRef.current) clearTimeout(settingsTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", state.settings.theme === "dark");
  }, [state.settings.theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("compact", state.settings.compact);
  }, [state.settings.compact]);

  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    setToast({ id: Date.now(), message, tone });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  const send = useCallback(
    async (command: Command): Promise<{ resultId: string; state?: AppState }> => {
      const response = await fetch("/api/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": user.csrfToken
        },
        body: JSON.stringify(command),
        credentials: "same-origin"
      });
      let payload: { message?: string; resultId?: string | null; state?: AppState; error?: string } | null = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok) {
        if (response.status === 401) {
          window.location.assign("/login");
        }
        throw new Error(payload?.message || "The change could not be saved.");
      }
      if (payload?.state) setState(payload.state);
      return { resultId: payload?.resultId ?? "", state: payload?.state };
    },
    [user.csrfToken]
  );

  const run = useCallback(
    async (command: Command, successMessage?: string): Promise<string> => {
      try {
        const result = await send(command);
        if (successMessage) notify(successMessage, "success");
        return result.resultId;
      } catch (error) {
        notify(error instanceof Error ? error.message : "The change could not be saved.", "error");
        return "";
      }
    },
    [notify, send]
  );

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/state", { credentials: "same-origin", cache: "no-store" });
      if (response.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (!response.ok) return;
      const payload = (await response.json()) as { state: AppState };
      if (payload.state) setState(payload.state);
    } catch {
      // A transient refresh failure leaves the last known state visible.
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } finally {
      window.location.assign("/login");
    }
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
      pendingSettingsRef.current = { ...pendingSettingsRef.current, ...patch };
      if (settingsTimerRef.current) clearTimeout(settingsTimerRef.current);
      settingsTimerRef.current = setTimeout(() => {
        const pending = pendingSettingsRef.current;
        pendingSettingsRef.current = {};
        if (Object.keys(pending).length === 0) return;
        void send({ type: "settings.update", patch: pending }).catch((error) => {
          notify(error instanceof Error ? error.message : "Settings could not be saved.", "error");
        });
      }, 450);
    },
    [notify, send]
  );

  const markRead = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((item) => (item.id === id ? { ...item, read: true } : item))
      }));
      void run({ type: "notification.read", id });
    },
    [run]
  );

  const markAllRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((item) => ({ ...item, read: true }))
    }));
    void run({ type: "notification.readAll" });
  }, [run]);

  const addWorkOrder = useCallback(
    (wo: Omit<WorkOrder, "id">) =>
      run({ type: "workOrder.create", payload: wo }).then((id) => {
        if (id) notify(`Work order ${id} created`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateWorkOrder = useCallback(
    (id: string, patch: Partial<WorkOrder>) => run({ type: "workOrder.update", id, patch }),
    [run]
  );

  const completeWorkOrder = useCallback(
    (id: string, signedBy?: string) =>
      run({ type: "workOrder.complete", id, signedBy }).then((resultId) => {
        if (resultId) notify(`${id} marked complete`, "success");
        return resultId;
      }),
    [notify, run]
  );

  const deleteWorkOrder = useCallback(
    (id: string) =>
      run({ type: "workOrder.delete", id }).then((resultId) => {
        if (resultId) notify(`${id} deleted`, "info");
        return resultId;
      }),
    [notify, run]
  );

  const addDevice = useCallback(
    (device: Omit<Device, "id" | "tag"> | ClientDevicePayload) =>
      run({ type: "device.create", payload: device }).then((id) => {
        if (id) notify(`Asset ${id} added`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateDevice = useCallback(
    (id: string, patch: Partial<Device>) => run({ type: "device.update", id, patch }),
    [run]
  );

  const addPM = useCallback(
    (pm: Omit<PMSchedule, "id">) =>
      run({ type: "pm.create", payload: pm }).then((id) => {
        if (id) notify("PM schedule created", "success");
        return id;
      }),
    [notify, run]
  );

  const completePM = useCallback(
    (id: string) =>
      run({ type: "pm.complete", id }).then((resultId) => {
        if (resultId) notify("Preventive maintenance recorded", "success");
        return resultId;
      }),
    [notify, run]
  );

  const generatePMWorkOrder = useCallback(
    (id: string) =>
      run({ type: "pm.dispatch", id }).then((resultId) => {
        if (resultId) notify(`Work order ${resultId} ready`, "success");
        return resultId;
      }),
    [notify, run]
  );

  const addCalibration = useCallback(
    (cal: Omit<Calibration, "id">) =>
      run({ type: "calibration.create", payload: cal }).then((id) => {
        if (id) notify("Calibration record saved", "success");
        return id;
      }),
    [notify, run]
  );

  const addPart = useCallback(
    (part: Omit<Part, "id">) =>
      run({ type: "part.create", payload: part }).then((id) => {
        if (id) notify("Part added to inventory", "success");
        return id;
      }),
    [notify, run]
  );

  const adjustStock = useCallback(
    (id: string, delta: number) =>
      run({ type: "part.adjustStock", id, delta }).then((resultId) => {
        if (resultId) notify(`Stock adjusted (${delta > 0 ? "+" : ""}${delta})`, "info");
        return resultId;
      }),
    [notify, run]
  );

  const receiveStock = useCallback(
    (id: string) =>
      run({ type: "part.receiveStock", id }).then((resultId) => {
        if (resultId) notify("Purchase order received into stock", "success");
        return resultId;
      }),
    [notify, run]
  );

  const addTicket = useCallback(
    (ticket: TicketCreatePayload) =>
      run({ type: "ticket.create", payload: ticket }).then((id) => {
        if (id) notify(`Ticket ${id} submitted`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateTicket = useCallback(
    (id: string, patch: Partial<Ticket>) => run({ type: "ticket.update", id, patch }),
    [run]
  );

  const sendTicketMessage = useCallback(
    (id: string, body: string, visibility: "client" | "internal" = "client") =>
      run({ type: "ticket.message", id, message: { body, visibility } }).then((resultId) => {
        if (resultId) notify("Reply posted", "success");
        return resultId;
      }),
    [notify, run]
  );

  const convertTicket = useCallback(
    (id: string) =>
      run({ type: "ticket.convert", id }).then((resultId) => {
        if (resultId) notify(`Ticket converted to ${resultId}`, "success");
        return resultId;
      }),
    [notify, run]
  );

  const addCompliance = useCallback(
    (doc: Omit<ComplianceDoc, "id">) =>
      run({ type: "compliance.create", payload: doc }).then((id) => {
        if (id) notify("Compliance document added", "success");
        return id;
      }),
    [notify, run]
  );

  const updateCompliance = useCallback(
    (id: string, patch: Partial<ComplianceDoc>) => run({ type: "compliance.update", id, patch }),
    [run]
  );

  const addClient = useCallback(
    (payload: Omit<Client, "id">) =>
      run({ type: "client.create", payload }).then((id) => { if (id) notify("Client created", "success"); return id; }),
    [notify, run]
  );
  const updateClient = useCallback(
    (id: string, patch: Partial<Client>) => run({ type: "client.update", id, patch }).then((r) => { notify("Client updated", "success"); return r; }),
    [notify, run]
  );
  const deleteClient = useCallback(
    (id: string) => run({ type: "client.delete", id }).then((r) => { notify("Client removed", "success"); return r; }),
    [notify, run]
  );

  const addVendor = useCallback(
    (vendor: Omit<Vendor, "id">) =>
      run({ type: "vendor.create", payload: vendor }).then((id) => {
        if (id) notify(`${vendor.name} added to the vendor directory`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateVendor = useCallback(
    (id: string, patch: Partial<Vendor>) => run({ type: "vendor.update", id, patch }),
    [run]
  );

  const addContract = useCallback(
    (contract: Omit<Contract, "id">) =>
      run({ type: "contract.create", payload: contract }).then((id) => {
        if (id) notify(`Contract ${id} created`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateContract = useCallback(
    (id: string, patch: Partial<Contract>) => run({ type: "contract.update", id, patch }),
    [run]
  );

  const addTeamMember = useCallback(
    (member: Omit<TeamMember, "id">) =>
      run({ type: "team.create", payload: member }).then((id) => {
        if (id) notify(`${member.name} added to the team`, "success");
        return id;
      }),
    [notify, run]
  );

  const updateTeamMember = useCallback(
    (id: string, patch: Partial<TeamMember>) => run({ type: "team.update", id, patch }),
    [run]
  );

  const resetDemo = useCallback(async () => {
    await run({ type: "admin.reset" }, "Sample operational data restored");
  }, [run]);

  const createUser = useCallback(
    (payload: Parameters<StoreValue["createUser"]>[0]) =>
      run({ type: "user.create", payload }).then((id) => {
        if (id) notify("User account created", "success");
        return id;
      }),
    [notify, run]
  );

  const updateUser = useCallback(
    (id: string, patch: Parameters<StoreValue["updateUser"]>[1]) =>
      run({ type: "user.update", id, patch }).then((resultId) => {
        if (resultId) notify("User account updated", "success");
        return resultId;
      }),
    [notify, run]
  );

  const setUserPassword = useCallback(
    (id: string, password: string) =>
      run({ type: "user.password", id, password }).then((resultId) => {
        if (resultId) notify("Password reset. Existing sessions were revoked.", "success");
        return resultId;
      }),
    [notify, run]
  );

  const canWrite = user.role !== "Viewer";
  const canManage = user.role === "Admin" || user.role === "Manager";
  const canAdmin = user.role === "Admin";
  const isClient = user.role === "Client";

  const value = useMemo<StoreValue>(
    () => ({
      state,
      hydrated,
      currentUser: user,
      canWrite,
      canManage,
      canAdmin,
      isClient,
      toast,
      notify,
      refresh,
      signOut,
      updateSettings,
      markRead,
      markAllRead,
      addWorkOrder,
      updateWorkOrder,
      completeWorkOrder,
      deleteWorkOrder,
      addDevice,
      updateDevice,
      addPM,
      completePM,
      generatePMWorkOrder,
      addCalibration,
      addPart,
      adjustStock,
      receiveStock,
      addTicket,
      updateTicket,
      sendTicketMessage,
      convertTicket,
      addCompliance,
      updateCompliance,
      addClient,
      addVendor,
      updateClient,
      deleteClient,
      updateVendor,
      addContract,
      updateContract,
      addTeamMember,
      updateTeamMember,
      resetDemo,
      createUser,
      updateUser,
      setUserPassword
    }),
    [
      state,
      hydrated,
      user,
      canWrite,
      canManage,
      canAdmin,
      toast,
      notify,
      refresh,
      signOut,
      updateSettings,
      markRead,
      markAllRead,
      addWorkOrder,
      updateWorkOrder,
      completeWorkOrder,
      deleteWorkOrder,
      addDevice,
      updateDevice,
      addPM,
      completePM,
      generatePMWorkOrder,
      addCalibration,
      addPart,
      adjustStock,
      receiveStock,
      addTicket,
      updateTicket,
      sendTicketMessage,
      convertTicket,
      addCompliance,
      updateCompliance,
      addVendor,
      updateVendor,
      addContract,
      updateContract,
      addTeamMember,
      updateTeamMember,
      resetDemo,
      createUser,
      updateUser,
      setUserPassword
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
