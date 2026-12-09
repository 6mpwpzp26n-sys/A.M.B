'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import ForgotPasswordButton from './forgot-password-button';

type TabKey =
  | 'home'
  | 'purchases'
  | 'sales'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'cash'
  | 'accounting'
  | 'reports';

interface ProductRow {
  id: string;
  name: string;
  sku?: string | null;
  unit?: string | null;
  purchase_price?: number | null;
  sale_price?: number | null;
  quantity?: number | null;
  reorder_level?: number | null;
}

interface PartnerRow {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  balance?: number | null;
}

interface CashAccountRow {
  id: string;
  name: string;
  type?: string | null;
  balance?: number | null;
}

interface JournalEntryRow {
  id: string;
  entry_number?: string | null;
  entry_date?: string | null;
  description?: string | null;
  total_debit?: number | null;
  total_credit?: number | null;
  status?: string | null;
}

interface InvoiceItemDraft {
  product_id: string;
  quantity: number;
  unit_price: number;
}

function formatMoney(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  return num.toLocaleString('ar-LY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AmbCloudPage() {
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [customers, setCustomers] = useState<PartnerRow[]>([]);
  const [suppliers, setSuppliers] = useState<PartnerRow[]>([]);
  const [cashAccounts, setCashAccounts] = useState<CashAccountRow[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntryRow[]>([]);

  // حالة فاتورة المشتريات
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [purchaseCashId, setPurchaseCashId] = useState<string>('');
  const [purchaseItems, setPurchaseItems] = useState<InvoiceItemDraft[]>([
    { product_id: '', quantity: 1, unit_price: 0 },
  ]);
  const [purchaseNotes, setPurchaseNotes] = useState<string>('');
  const [submittingPurchase, setSubmittingPurchase] = useState<boolean>(false);

  // حالة فاتورة المبيعات
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [saleCashId, setSaleCashId] = useState<string>('');
  const [saleItems, setSaleItems] = useState<InvoiceItemDraft[]>([
    { product_id: '', quantity: 1, unit_price: 0 },
  ]);
  const [saleNotes, setSaleNotes] = useState<string>('');
  const [submittingSale, setSubmittingSale] = useState<boolean>(false);

  // إضافة صنف جديد
  const [newProductName, setNewProductName] = useState<string>('');
  const [newProductSku, setNewProductSku] = useState<string>('');
  const [newProductUnit, setNewProductUnit] = useState<string>('قطعة');
  const [newProductPurchasePrice, setNewProductPurchasePrice] = useState<string>('0');
  const [newProductSalePrice, setNewProductSalePrice] = useState<string>('0');
  const [newProductQty, setNewProductQty] = useState<string>('0');
  const [newProductReorder, setNewProductReorder] = useState<string>('5');

  // إضافة عميل / مورد
  const [partnerName, setPartnerName] = useState<string>('');
  const [partnerPhone, setPartnerPhone] = useState<string>('');
  const [partnerAddress, setPartnerAddress] = useState<string>('');
  const [partnerBalance, setPartnerBalance] = useState<string>('0');

  // إضافة حساب خزينة
  const [cashName, setCashName] = useState<string>('');
  const [cashType, setCashType] = useState<string>('cash');
  const [cashBalance, setCashBalance] = useState<string>('0');

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSessionEmail(data.session?.user?.email ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setSessionEmail(session?.user?.email ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [prodRes, custRes, suppRes, cashRes, jeRes] = await Promise.all([
        supabase.from('products').select('*').order('name', { ascending: true }),
        supabase.from('customers').select('*').order('name', { ascending: true }),
        supabase.from('suppliers').select('*').order('name', { ascending: true }),
        supabase.from('cash_accounts').select('*').order('name', { ascending: true }),
        supabase
          .from('journal_entries')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      if (!prodRes.error && prodRes.data) setProducts(prodRes.data as ProductRow[]);
      if (!custRes.error && custRes.data) setCustomers(custRes.data as PartnerRow[]);
      if (!suppRes.error && suppRes.data) setSuppliers(suppRes.data as PartnerRow[]);
      if (!cashRes.error && cashRes.data) setCashAccounts(cashRes.data as CashAccountRow[]);
      if (!jeRes.error && jeRes.data) setJournalEntries(jeRes.data as JournalEntryRow[]);

      if (!selectedSupplierId && suppRes.data && suppRes.data.length > 0) {
        setSelectedSupplierId(String(suppRes.data[0].id));
      }
      if (!selectedCustomerId && custRes.data && custRes.data.length > 0) {
        setSelectedCustomerId(String(custRes.data[0].id));
      }
      if (cashRes.data && cashRes.data.length > 0) {
        const firstCashId = String(cashRes.data[0].id);
        if (!purchaseCashId) setPurchaseCashId(firstCashId);
        if (!saleCashId) setSaleCashId(firstCashId);
      }
    } finally {
      setLoadingData(false);
    }
  }, [purchaseCashId, saleCashId, selectedCustomerId, selectedSupplierId]);

  useEffect(() => {
    if (sessionEmail) {
      loadAllData();
    }
  }, [sessionEmail, loadAllData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailInput.trim(),
        password: passwordInput,
      });
      if (error) {
        setAuthError(error.message || 'تعذر تسجيل الدخول، تحقق من البريد وكلمة المرور.');
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setFeedbackMessage(null);
  };

  const totalInventoryValue = useMemo(
    () =>
      products.reduce(
        (sum, p) => sum + Number(p.quantity ?? 0) * Number(p.purchase_price ?? 0),
        0
      ),
    [products]
  );

  const lowStockProducts = useMemo(
    () =>
      products.filter(
        (p) => Number(p.quantity ?? 0) <= Number(p.reorder_level ?? 0)
      ),
    [products]
  );

  const totalCustomersBalance = useMemo(
    () => customers.reduce((sum, c) => sum + Number(c.balance ?? 0), 0),
    [customers]
  );

  const totalSuppliersBalance = useMemo(
    () => suppliers.reduce((sum, s) => sum + Number(s.balance ?? 0), 0),
    [suppliers]
  );

  const totalCashBalance = useMemo(
    () => cashAccounts.reduce((sum, a) => sum + Number(a.balance ?? 0), 0),
    [cashAccounts]
  );

  const purchaseTotal = useMemo(
    () =>
      purchaseItems.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
        0
      ),
    [purchaseItems]
  );

  const saleTotal = useMemo(
    () =>
      saleItems.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
        0
      ),
    [saleItems]
  );

  const updatePurchaseItem = (
    index: number,
    field: keyof InvoiceItemDraft,
    value: string | number
  ) => {
    setPurchaseItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        if (field === 'product_id') {
          const prodId = String(value);
          const found = products.find((p) => String(p.id) === prodId);
          return {
            ...row,
            product_id: prodId,
            unit_price: found ? Number(found.purchase_price ?? 0) : row.unit_price,
          };
        }
        return { ...row, [field]: Number(value) };
      })
    );
  };

  const updateSaleItem = (
    index: number,
    field: keyof InvoiceItemDraft,
    value: string | number
  ) => {
    setSaleItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        if (field === 'product_id') {
          const prodId = String(value);
          const found = products.find((p) => String(p.id) === prodId);
          return {
            ...row,
            product_id: prodId,
            unit_price: found ? Number(found.sale_price ?? 0) : row.unit_price,
          };
        }
        return { ...row, [field]: Number(value) };
      })
    );
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage(null);
    const validItems = purchaseItems.filter(
      (i) => i.product_id && Number(i.quantity) > 0
    );
    if (!selectedSupplierId || validItems.length === 0) {
      setFeedbackMessage({
        type: 'error',
        text: 'يرجى اختيار المورد وإضافة صنف واحد على الأقل بكمية صحيحة.',
      });
      return;
    }

    setSubmittingPurchase(true);
    try {
      const { error } = await supabase.rpc('create_purchase_invoice', {
        p_supplier_id: selectedSupplierId,
        p_cash_account_id: purchaseCashId || null,
        p_items: validItems,
        p_notes: purchaseNotes.trim() || null,
      });

      if (error) {
        setFeedbackMessage({
          type: 'error',
          text: `فشل اعتماد فاتورة المشتريات: ${error.message}`,
        });
      } else {
        setFeedbackMessage({
          type: 'success',
          text: 'تم اعتماد فاتورة المشتريات وتحديث المخزون والحسابات بنجاح.',
        });
        setPurchaseItems([{ product_id: '', quantity: 1, unit_price: 0 }]);
        setPurchaseNotes('');
        await loadAllData();
      }
    } finally {
      setSubmittingPurchase(false);
    }
  };

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage(null);
    const validItems = saleItems.filter(
      (i) => i.product_id && Number(i.quantity) > 0
    );
    if (!selectedCustomerId || validItems.length === 0) {
      setFeedbackMessage({
        type: 'error',
        text: 'يرجى اختيار العميل وإضافة صنف واحد على الأقل بكمية صحيحة.',
      });
      return;
    }

    setSubmittingSale(true);
    try {
      const { error } = await supabase.rpc('create_sale_invoice', {
        p_customer_id: selectedCustomerId,
        p_cash_account_id: saleCashId || null,
        p_items: validItems,
        p_notes: saleNotes.trim() || null,
      });

      if (error) {
        setFeedbackMessage({
          type: 'error',
          text: `فشل اعتماد فاتورة المبيعات: ${error.message}`,
        });
      } else {
        setFeedbackMessage({
          type: 'success',
          text: 'تم اعتماد فاتورة المبيعات وتحديث المخزون والحسابات بنجاح.',
        });
        setSaleItems([{ product_id: '', quantity: 1, unit_price: 0 }]);
        setSaleNotes('');
        await loadAllData();
      }
    } finally {
      setSubmittingSale(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage(null);
    if (!newProductName.trim()) {
      setFeedbackMessage({ type: 'error', text: 'يرجى إدخال اسم الصنف.' });
      return;
    }
    const { error } = await supabase.from('products').insert({
      name: newProductName.trim(),
      sku: newProductSku.trim() || null,
      unit: newProductUnit.trim() || 'قطعة',
      purchase_price: Number(newProductPurchasePrice || 0),
      sale_price: Number(newProductSalePrice || 0),
      quantity: Number(newProductQty || 0),
      reorder_level: Number(newProductReorder || 5),
    });

    if (error) {
      setFeedbackMessage({ type: 'error', text: `خطأ في إضافة الصنف: ${error.message}` });
    } else {
      setFeedbackMessage({ type: 'success', text: 'تمت إضافة الصنف إلى المخزون.' });
      setNewProductName('');
      setNewProductSku('');
      setNewProductPurchasePrice('0');
      setNewProductSalePrice('0');
      setNewProductQty('0');
      setNewProductReorder('5');
      await loadAllData();
    }
  };

  const handleAddPartner = async (
    e: React.FormEvent,
    table: 'customers' | 'suppliers'
  ) => {
    e.preventDefault();
    setFeedbackMessage(null);
    if (!partnerName.trim()) {
      setFeedbackMessage({
        type: 'error',
        text: table === 'customers' ? 'يرجى إدخال اسم العميل.' : 'يرجى إدخال اسم المورد.',
      });
      return;
    }

    const { error } = await supabase.from(table).insert({
      name: partnerName.trim(),
      phone: partnerPhone.trim() || null,
      address: partnerAddress.trim() || null,
      balance: Number(partnerBalance || 0),
    });

    if (error) {
      setFeedbackMessage({ type: 'error', text: `خطأ في الحفظ: ${error.message}` });
    } else {
      setFeedbackMessage({
        type: 'success',
        text: table === 'customers' ? 'تمت إضافة العميل بنجاح.' : 'تمت إضافة المورد بنجاح.',
      });
      setPartnerName('');
      setPartnerPhone('');
      setPartnerAddress('');
      setPartnerBalance('0');
      await loadAllData();
    }
  };

  const handleAddCashAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMessage(null);
    if (!cashName.trim()) {
      setFeedbackMessage({ type: 'error', text: 'يرجى إدخال اسم الخزينة أو الحساب.' });
      return;
    }

    const { error } = await supabase.from('cash_accounts').insert({
      name: cashName.trim(),
      type: cashType,
      balance: Number(cashBalance || 0),
    });

    if (error) {
      setFeedbackMessage({
        type: 'error',
        text: `خطأ في إضافة حساب الخزينة: ${error.message}`,
      });
    } else {
      setFeedbackMessage({ type: 'success', text: 'تمت إضافة حساب الخزينة بنجاح.' });
      setCashName('');
      setCashBalance('0');
      await loadAllData();
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow px-6 py-4 text-sm font-medium text-slate-700">
          جاري التحقق من الجلسة...
        </div>
      </main>
    );
  }

  if (!sessionEmail) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-6 space-y-5">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold text-slate-900">A.M.B Cloud</h1>
            <p className="text-sm text-slate-500">
              تسجيل الدخول إلى المنظومة المحاسبية والإدارية
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                كلمة المرور
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <ForgotPasswordButton email={emailInput} />
            </div>

            {authError && (
              <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs p-3">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition"
            >
              {authSubmitting ? 'جاري الدخول...' : 'تسجيل الدخول'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const navItems: { key: TabKey; label: string }[] = [
    { key: 'home', label: 'الرئيسية' },
    { key: 'purchases', label: 'المشتريات' },
    { key: 'sales', label: 'المبيعات' },
    { key: 'inventory', label: 'المخزون' },
    { key: 'customers', label: 'العملاء' },
    { key: 'suppliers', label: 'الموردون' },
    { key: 'cash', label: 'الخزينة' },
    { key: 'accounting', label: 'المحاسبة' },
    { key: 'reports', label: 'التقارير' },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">منظومة A.M.B المحاسبية</h1>
            <p className="text-xs text-slate-500">المستخدم: {sessionEmail}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAllData}
              disabled={loadingData}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              {loadingData ? 'تحديث...' : 'تحديث البيانات'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 text-xs font-medium"
            >
              خروج
            </button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 pb-2.5 flex gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setFeedbackMessage(null);
                  setActiveTab(item.key);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto p-4 space-y-4">
        {feedbackMessage && (
          <div
            className={`rounded-xl p-3.5 text-sm font-medium border ${
              feedbackMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedbackMessage.text}
          </div>
        )}

        {activeTab === 'home' && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">قيمة المخزون الحالية</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatMoney(totalInventoryValue)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  عدد الأصناف: {products.length}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">أرصدة الخزينة والحسابات</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatMoney(totalCashBalance)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  عدد الحسابات: {cashAccounts.length}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">أرصدة العملاء</p>
                <p className="text-xl font-bold text-blue-700 mt-1">
                  {formatMoney(totalCustomersBalance)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  عدد العملاء: {customers.length}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <p className="text-xs text-slate-500">أرصدة الموردين</p>
                <p className="text-xl font-bold text-amber-700 mt-1">
                  {formatMoney(totalSuppliersBalance)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  عدد الموردين: {suppliers.length}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-3">
                أصناف قريبة من حد الطلب ({lowStockProducts.length})
              </h2>
              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد أصناف تحت حد الطلب حالياً.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-right border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th className="py-2 px-3">الصنف</th>
                        <th className="py-2 px-3">الكمية الحالية</th>
                        <th className="py-2 px-3">حد الطلب</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockProducts.map((p) => (
                        <tr key={p.id} className="border-b border-slate-100">
                          <td className="py-2 px-3 font-medium">{p.name}</td>
                          <td className="py-2 px-3 text-red-600 font-bold">
                            {Number(p.quantity ?? 0)}
                          </td>
                          <td className="py-2 px-3">{Number(p.reorder_level ?? 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'purchases' && (
          <section className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              فاتورة مشتريات جديدة (create_purchase_invoice)
            </h2>
            <form onSubmit={handleCreatePurchase} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    المورد
                  </label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">اختر المورد...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    حساب الدفع / الخزينة
                  </label>
                  <select
                    value={purchaseCashId}
                    onChange={(e) => setPurchaseCashId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">آجل / بدون دفع مباشر</option>
                    {cashAccounts.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name} ({formatMoney(c.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">بنود الفاتورة</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPurchaseItems((prev) => [
                        ...prev,
                        { product_id: '', quantity: 1, unit_price: 0 },
                      ])
                    }
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800"
                  >
                    + إضافة صنف
                  </button>
                </div>

                {purchaseItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                  >
                    <div className="sm:col-span-6">
                      <select
                        value={item.product_id}
                        onChange={(e) =>
                          updatePurchaseItem(idx, 'product_id', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      >
                        <option value="">اختر الصنف...</option>
                        {products.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.name} (متاح: {Number(p.quantity ?? 0)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          updatePurchaseItem(idx, 'quantity', e.target.value)
                        }
                        placeholder="الكمية"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.unit_price}
                        onChange={(e) =>
                          updatePurchaseItem(idx, 'unit_price', e.target.value)
                        }
                        placeholder="سعر الشراء"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="sm:col-span-1 text-left">
                      {purchaseItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPurchaseItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-xs text-red-600 hover:underline font-semibold"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ملاحظات
                </label>
                <input
                  type="text"
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  placeholder="ملاحظات إضافية على الفاتورة..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
                <div className="text-base font-bold text-slate-900">
                  الإجمالي: {formatMoney(purchaseTotal)}
                </div>
                <button
                  type="submit"
                  disabled={submittingPurchase}
                  className="rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold"
                >
                  {submittingPurchase ? 'جاري الاعتماد...' : 'اعتماد فاتورة المشتريات'}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'sales' && (
          <section className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              فاتورة مبيعات جديدة (create_sale_invoice)
            </h2>
            <form onSubmit={handleCreateSale} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    العميل
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">اختر العميل...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    حساب التحصيل / الخزينة
                  </label>
                  <select
                    value={saleCashId}
                    onChange={(e) => setSaleCashId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">آجل / بدون تحصيل مباشر</option>
                    {cashAccounts.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name} ({formatMoney(c.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">بنود الفاتورة</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSaleItems((prev) => [
                        ...prev,
                        { product_id: '', quantity: 1, unit_price: 0 },
                      ])
                    }
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-800"
                  >
                    + إضافة صنف
                  </button>
                </div>

                {saleItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                  >
                    <div className="sm:col-span-6">
                      <select
                        value={item.product_id}
                        onChange={(e) =>
                          updateSaleItem(idx, 'product_id', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      >
                        <option value="">اختر الصنف...</option>
                        {products.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.name} (متاح: {Number(p.quantity ?? 0)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          updateSaleItem(idx, 'quantity', e.target.value)
                        }
                        placeholder="الكمية"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateSaleItem(idx, 'unit_price', e.target.value)
                        }
                        placeholder="سعر البيع"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      />
                    </div>
                    <div className="sm:col-span-1 text-left">
                      {saleItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSaleItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-red-600 hover:underline font-semibold"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ملاحظات
                </label>
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder="ملاحظات إضافية على الفاتورة..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
                <div className="text-base font-bold text-slate-900">
                  الإجمالي: {formatMoney(saleTotal)}
                </div>
                <button
                  type="submit"
                  disabled={submittingSale}
                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold"
                >
                  {submittingSale ? 'جاري الاعتماد...' : 'اعتماد فاتورة المبيعات'}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'inventory' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddProduct}
              className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم الصنف
                </label>
                <input
                  type="text"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الرمز (SKU)
                </label>
                <input
                  type="text"
                  value={newProductSku}
                  onChange={(e) => setNewProductSku(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  سعر الشراء
                </label>
                <input
                  type="number"
                  step="any"
                  value={newProductPurchasePrice}
                  onChange={(e) => setNewProductPurchasePrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  سعر البيع
                </label>
                <input
                  type="number"
                  step="any"
                  value={newProductSalePrice}
                  onChange={(e) => setNewProductSalePrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الكمية / حد الطلب
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="any"
                    value={newProductQty}
                    onChange={(e) => setNewProductQty(e.target.value)}
                    className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    value={newProductReorder}
                    onChange={(e) => setNewProductReorder(e.target.value)}
                    className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-2 px-4 text-sm font-semibold"
              >
                إضافة صنف
              </button>
            </form>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">قائمة المخزون</h2>
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3">الصنف</th>
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">الكمية</th>
                    <th className="py-2 px-3">سعر الشراء</th>
                    <th className="py-2 px-3">سعر البيع</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium">{p.name}</td>
                      <td className="py-2 px-3 text-slate-500">{p.sku || '-'}</td>
                      <td className="py-2 px-3 font-semibold">{Number(p.quantity ?? 0)}</td>
                      <td className="py-2 px-3">{formatMoney(p.purchase_price)}</td>
                      <td className="py-2 px-3">{formatMoney(p.sale_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(activeTab === 'customers' || activeTab === 'suppliers') && (
          <section className="space-y-4">
            <form
              onSubmit={(e) => handleAddPartner(e, activeTab)}
              className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الاسم
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الهاتف
                </label>
                <input
                  type="text"
                  value={partnerPhone}
                  onChange={(e) => setPartnerPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  العنوان
                </label>
                <input
                  type="text"
                  value={partnerAddress}
                  onChange={(e) => setPartnerAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الرصيد الافتتاحي
                </label>
                <input
                  type="number"
                  step="any"
                  value={partnerBalance}
                  onChange={(e) => setPartnerBalance(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-2 px-4 text-sm font-semibold"
              >
                {activeTab === 'customers' ? 'إضافة عميل' : 'إضافة مورد'}
              </button>
            </form>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">
                {activeTab === 'customers' ? 'قائمة العملاء' : 'قائمة الموردين'}
              </h2>
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3">الاسم</th>
                    <th className="py-2 px-3">الهاتف</th>
                    <th className="py-2 px-3">العنوان</th>
                    <th className="py-2 px-3">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeTab === 'customers' ? customers : suppliers).map((row) => (
                    <tr key={row.id} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium">{row.name}</td>
                      <td className="py-2 px-3 text-slate-500">{row.phone || '-'}</td>
                      <td className="py-2 px-3 text-slate-500">{row.address || '-'}</td>
                      <td className="py-2 px-3 font-semibold">{formatMoney(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'cash' && (
          <section className="space-y-4">
            <form
              onSubmit={handleAddCashAccount}
              className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  اسم الخزينة / المصرف
                </label>
                <input
                  type="text"
                  value={cashName}
                  onChange={(e) => setCashName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  النوع
                </label>
                <select
                  value={cashType}
                  onChange={(e) => setCashType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="cash">نقدي (Cash)</option>
                  <option value="bank">مصرفي (Bank)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الرصيد الافتتاحي
                </label>
                <input
                  type="number"
                  step="any"
                  value={cashBalance}
                  onChange={(e) => setCashBalance(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-2 px-4 text-sm font-semibold"
              >
                إضافة حساب
              </button>
            </form>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">
                حسابات الخزينة والمصارف
              </h2>
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="py-2 px-3">الحساب</th>
                    <th className="py-2 px-3">النوع</th>
                    <th className="py-2 px-3">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {cashAccounts.map((acc) => (
                    <tr key={acc.id} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium">{acc.name}</td>
                      <td className="py-2 px-3 text-slate-500">{acc.type || 'cash'}</td>
                      <td className="py-2 px-3 font-bold text-emerald-700">
                        {formatMoney(acc.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'accounting' && (
          <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm overflow-x-auto">
            <h2 className="text-base font-bold text-slate-900 mb-3">القيود اليومية</h2>
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3">رقم القيد</th>
                  <th className="py-2 px-3">التاريخ</th>
                  <th className="py-2 px-3">البيان</th>
                  <th className="py-2 px-3">مدين</th>
                  <th className="py-2 px-3">دائن</th>
                  <th className="py-2 px-3">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {journalEntries.map((je) => (
                  <tr key={je.id} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-medium">{je.entry_number || je.id}</td>
                    <td className="py-2 px-3 text-slate-500">{je.entry_date || '-'}</td>
                    <td className="py-2 px-3">{je.description || '-'}</td>
                    <td className="py-2 px-3">{formatMoney(je.total_debit)}</td>
                    <td className="py-2 px-3">{formatMoney(je.total_credit)}</td>
                    <td className="py-2 px-3">{je.status || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {activeTab === 'reports' && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs text-slate-500">تقرير المخزون</p>
              <p className="text-lg font-bold text-slate-900">
                {formatMoney(totalInventoryValue)}
              </p>
              <p className="text-xs text-slate-500">
                إجمالي الأصناف: {products.length} | منخفضة المخزون: {lowStockProducts.length}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs text-slate-500">تقرير الذمم المدينة والدائنة</p>
              <p className="text-sm font-bold text-blue-700">
                العملاء: {formatMoney(totalCustomersBalance)}
              </p>
              <p className="text-sm font-bold text-amber-700">
                الموردون: {formatMoney(totalSuppliersBalance)}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs text-slate-500">تقرير السيولة والخزينة</p>
              <p className="text-lg font-bold text-emerald-700">
                {formatMoney(totalCashBalance)}
              </p>
              <p className="text-xs text-slate-500">
                عدد حسابات الخزينة والمصارف: {cashAccounts.length}
              </p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
