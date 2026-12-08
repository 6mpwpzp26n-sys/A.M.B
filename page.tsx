'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';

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
  product_code: string | null;
  product_name: string;
  quantity: number;
  purchase_price: number;
  selling_price: number;
  min_quantity: number | null;
  unit: string | null;
  is_active: boolean;
}

interface PartnerRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number | null;
}

interface CashAccountRow {
  id: string;
  name: string;
  account_type: string | null;
  opening_balance: number | null;
  is_active: boolean;
}

interface InvoiceLineInput {
  product_id: string;
  quantity: number;
  price: number;
}

export default function AMBCloudPage() {
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [suppliers, setSuppliers] = useState<PartnerRow[]>([]);
  const [customers, setCustomers] = useState<PartnerRow[]>([]);
  const [cashAccounts, setCashAccounts] = useState<CashAccountRow[]>([]);
  const [journalEntries, setJournalEntries] = useState<any[]>([]);

  // بحث المخزون
  const [searchQuery, setSearchQuery] = useState('');

  // إضافة صنف جديد
  const [newProdCode, setNewProdCode] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('قطعة');
  const [newProdPurchasePrice, setNewProdPurchasePrice] = useState('10');
  const [newProdSellingPrice, setNewProdSellingPrice] = useState('20');

  // فاتورة مشتريات
  const [supplierId, setSupplierId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paidAmount, setPaidAmount] = useState('0');
  const [selectedCashId, setSelectedCashId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<InvoiceLineInput[]>([
    { product_id: '', quantity: 1, price: 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  // فاتورة مبيعات
  const [saleCustomerId, setSaleCustomerId] = useState('');
  const [saleProductId, setSaleProductId] = useState('');
  const [saleQty, setSaleQty] = useState('1');
  const [salePrice, setSalePrice] = useState('20');
  const [salePaid, setSalePaid] = useState('0');
  const [saleSubmitting, setSaleSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessionEmail(data.session?.user?.email ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user?.email ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function loadAllData() {
    const [prodRes, supRes, cusRes, cashRes, jeRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, product_code, product_name, quantity, purchase_price, selling_price, min_quantity, unit, is_active')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('suppliers')
        .select('id, name, phone, address, balance')
        .order('name')
        .limit(100),
      supabase
        .from('customers')
        .select('id, name, phone, address, balance')
        .order('name')
        .limit(100),
      supabase
        .from('cash_accounts')
        .select('id, name, account_type, opening_balance, is_active')
        .eq('is_active', true)
        .order('name')
        .limit(50),
      supabase
        .from('journal_entries')
        .select('*')
        .order('entry_number', { ascending: false })
        .limit(30),
    ]);

    if (!prodRes.error && prodRes.data) {
      setProducts(prodRes.data);
      setLines((prev) =>
        prev.map((l, idx) =>
          idx === 0 && !l.product_id && prodRes.data[0]
            ? {
                product_id: prodRes.data[0].id,
                quantity: l.quantity || 1,
                price: Number(prodRes.data[0].purchase_price ?? 0),
              }
            : l
        )
      );
      if (!saleProductId && prodRes.data[0]) {
        setSaleProductId(prodRes.data[0].id);
        setSalePrice(String(prodRes.data[0].selling_price ?? 20));
      }
    }

    if (!supRes.error && supRes.data) {
      setSuppliers(supRes.data);
      if (!supplierId && supRes.data[0]) setSupplierId(supRes.data[0].id);
    }

    if (!cusRes.error && cusRes.data) {
      setCustomers(cusRes.data);
      if (!saleCustomerId && cusRes.data[0]) setSaleCustomerId(cusRes.data[0].id);
    }

    if (!cashRes.error && cashRes.data) {
      setCashAccounts(cashRes.data);
      if (!selectedCashId && cashRes.data[0]) setSelectedCashId(cashRes.data[0].id);
    }

    if (!jeRes.error && jeRes.data) {
      setJournalEntries(jeRes.data);
    }
  }

  useEffect(() => {
    if (sessionEmail) {
      loadAllData();
    }
  }, [sessionEmail]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput.trim(),
      password: passwordInput,
    });
    if (error) {
      setAuthError(error.message);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setStatusMessage(null);
  }

  const grandTotal = useMemo(() => {
    return lines.reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const p = Number(item.price) || 0;
      return sum + Number((q * p).toFixed(2));
    }, 0);
  }, [lines]);

  function addLine() {
    const first = products[0];
    setLines((prev) => [
      ...prev,
      {
        product_id: first?.id ?? '',
        quantity: 1,
        price: first ? Number(first.purchase_price ?? 0) : 0,
      },
    ]);
  }

  function removeLine(index: number) {
    if (lines.length === 1) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLine(index: number, patch: Partial<InvoiceLineInput>) {
    setLines((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, ...patch };
        if (patch.product_id) {
          const found = products.find((p) => p.id === patch.product_id);
          if (found) next.price = Number(found.purchase_price ?? 0);
        }
        return next;
      })
    );
  }

  async function handleSavePurchase(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const cleanItems = lines
        .filter((l) => l.product_id && Number(l.quantity) > 0)
        .map((l) => ({
          product_id: l.product_id,
          quantity: Number(l.quantity),
          price: Number(l.price),
        }));

      const paidNum = Number(paidAmount) || 0;

      const { data, error } = await supabase.rpc('create_purchase_invoice', {
        p_request_key: crypto.randomUUID(),
        p_supplier_id: supplierId,
        p_items: cleanItems,
        p_paid: paidNum,
        p_cash_account_id: paidNum > 0 ? selectedCashId || null : null,
        p_invoice_date: invoiceDate,
        p_notes: notes.trim() || null,
      });

      if (error) throw error;

      setStatusMessage({
        type: 'ok',
        text: `تم حفظ الفاتورة وترحيل القيد بنجاح — رقم الفاتورة: ${data?.invoice_number ?? ''} | الإجمالي: ${data?.total ?? grandTotal}`,
      });
      await loadAllData();
    } catch (err: any) {
      setStatusMessage({
        type: 'err',
        text: err?.message || 'تعذر حفظ فاتورة المشتريات',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    setSaleSubmitting(true);

    try {
      const paidNum = Number(salePaid) || 0;

      const { data, error } = await supabase.rpc('create_sale_invoice', {
        p_request_key: crypto.randomUUID(),
        p_customer_id: saleCustomerId,
        p_items: [
          {
            product_id: saleProductId,
            quantity: Number(saleQty),
            price: Number(salePrice),
          },
        ],
        p_paid: paidNum,
        p_cash_account_id: paidNum > 0 ? selectedCashId || null : null,
        p_invoice_date: invoiceDate,
        p_notes: 'فاتورة مبيعات من A.M.B Cloud',
      });

      if (error) throw error;

      setStatusMessage({
        type: 'ok',
        text: `تم إنشاء فاتورة المبيعات وترحيلها — رقم الفاتورة: ${data?.invoice_number ?? ''} | تكلفة البضاعة المباعة: ${data?.cost_of_goods_sold ?? ''}`,
      });
      await loadAllData();
    } catch (err: any) {
      setStatusMessage({
        type: 'err',
        text: err?.message || 'تعذر إنشاء فاتورة المبيعات',
      });
    } finally {
      setSaleSubmitting(false);
    }
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    const { error } = await supabase.from('products').insert({
      product_code: newProdCode.trim() || `PRD-${Date.now().toString().slice(-5)}`,
      product_name: newProdName.trim(),
      unit: newProdUnit.trim() || 'قطعة',
      quantity: 0,
      purchase_price: Number(newProdPurchasePrice) || 0,
      selling_price: Number(newProdSellingPrice) || 0,
      is_active: true,
    });

    if (error) {
      setStatusMessage({ type: 'err', text: error.message });
      return;
    }

    setNewProdCode('');
    setNewProdName('');
    setStatusMessage({ type: 'ok', text: 'تمت إضافة الصنف إلى المخزون بنجاح' });
    await loadAllData();
  }

  const filteredProducts = products.filter((p) => {
    const label = `${p.product_code ?? ''} ${p.product_name ?? ''}`.toLowerCase();
    return label.includes(searchQuery.trim().toLowerCase());
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-600">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  if (!sessionEmail) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4"
        >
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-blue-950">A.M.B Cloud</h1>
            <p className="text-sm text-slate-500">منظومة محاسبية متكاملة — تسجيل الدخول</p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
              {authError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">كلمة المرور</label>
            <input
              type="password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-900 hover:bg-blue-800 text-white font-semibold py-2.5 text-sm"
          >
            دخول إلى المنظومة
          </button>
        </form>
      </div>
    );
  }

  const navItems: Array<{ key: TabKey; label: string }> = [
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

  const homeCards: Array<{
    key: TabKey;
    title: string;
    subtitle: string;
    bg: string;
    btnBg: string;
  }> = [
    { key: 'purchases', title: 'المشتريات', subtitle: 'فواتير المشتريات', bg: 'bg-amber-50 border-amber-200', btnBg: 'bg-amber-600 hover:bg-amber-700' },
    { key: 'suppliers', title: 'الموردون', subtitle: 'الحسابات والسداد', bg: 'bg-sky-50 border-sky-200', btnBg: 'bg-blue-700 hover:bg-blue-800' },
    { key: 'cash', title: 'الخزينة', subtitle: 'المقبوضات والمدفوعات', bg: 'bg-emerald-50 border-emerald-200', btnBg: 'bg-emerald-700 hover:bg-emerald-800' },
    { key: 'sales', title: 'المبيعات', subtitle: 'فواتير المبيعات', bg: 'bg-rose-50 border-rose-200', btnBg: 'bg-rose-700 hover:bg-rose-800' },
    { key: 'inventory', title: 'المخزون', subtitle: 'الأصناف والمخزون', bg: 'bg-blue-50 border-blue-200', btnBg: 'bg-blue-800 hover:bg-blue-900' },
    { key: 'customers', title: 'العملاء', subtitle: 'الحسابات وسندات القبض', bg: 'bg-teal-50 border-teal-200', btnBg: 'bg-teal-700 hover:bg-teal-800' },
    { key: 'reports', title: 'التقارير', subtitle: 'تقارير شاملة', bg: 'bg-purple-50 border-purple-200', btnBg: 'bg-purple-700 hover:bg-purple-800' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-gradient-to-l from-blue-950 via-blue-900 to-blue-950 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('home')}
            className="bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-sm font-bold"
          >
            A.M.B Cloud
          </button>
          <span className="text-xs sm:text-sm text-blue-200">منظومة محاسبية متكاملة</span>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm">
          <span>{invoiceDate}</span>
          <span className="bg-white/10 px-2.5 py-1 rounded-md truncate max-w-[180px]">{sessionEmail}</span>
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-md font-medium"
          >
            خروج
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="w-full md:w-56 bg-blue-950 text-white p-2 md:p-3 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => {
                setActiveTab(item.key);
                setStatusMessage(null);
              }}
              className={`px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap text-right transition ${
                activeTab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'text-blue-100 hover:bg-blue-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </aside>

        <main className="flex-1 p-4 md:p-6 space-y-4">
          {statusMessage && (
            <div
              className={`p-3 rounded-lg text-sm font-medium border ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {activeTab === 'home' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {homeCards.map((card) => (
                <div
                  key={card.key}
                  className={`rounded-xl border p-5 flex flex-col items-center justify-between text-center gap-4 shadow-sm ${card.bg}`}
                >
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-slate-900">{card.title}</h2>
                    <p className="text-sm text-slate-600">{card.subtitle}</p>
                  </div>
                  <button
                    onClick={() => setActiveTab(card.key)}
                    className={`${card.btnBg} text-white text-sm font-semibold px-5 py-2 rounded-lg`}
                  >
                    دخول &lt;
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'purchases' && (
            <form
              onSubmit={handleSavePurchase}
              className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="bg-blue-900 text-white px-5 py-3 font-bold text-lg">
                فاتورة مشتريات
              </div>

              <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">المورد</label>
                    <select
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">التاريخ</label>
                    <input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => setInvoiceDate(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">المدفوع</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">الخزينة</label>
                    <select
                      value={selectedCashId}
                      onChange={(e) => setSelectedCashId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">— بدون دفع نقدي —</option>
                      {cashAccounts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b">
                        <th className="p-2.5 text-right">#</th>
                        <th className="p-2.5 text-right">الصنف</th>
                        <th className="p-2.5 text-right">الكمية</th>
                        <th className="p-2.5 text-right">سعر الشراء</th>
                        <th className="p-2.5 text-right">الإجمالي</th>
                        <th className="p-2.5 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((line, idx) => {
                        const lineTotal = ((Number(line.quantity) || 0) * (Number(line.price) || 0)).toFixed(2);
                        return (
                          <tr key={idx} className="border-b">
                            <td className="p-2.5">{idx + 1}</td>
                            <td className="p-2.5">
                              <select
                                value={line.product_id}
                                onChange={(e) => updateLine(idx, { product_id: e.target.value })}
                                required
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                              >
                                {products.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.product_name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                step="0.001"
                                min="0.001"
                                value={line.quantity}
                                onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) })}
                                className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                step="0.001"
                                min="0"
                                value={line.price}
                                onChange={(e) => updateLine(idx, { price: Number(e.target.value) })}
                                className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5"
                              />
                            </td>
                            <td className="p-2.5 font-semibold">{lineTotal}</td>
                            <td className="p-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => removeLine(idx)}
                                className="bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded text-xs"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={addLine}
                    className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-lg text-sm font-medium"
                  >
                    + إضافة صنف
                  </button>

                  <div className="bg-blue-950 text-white px-5 py-2.5 rounded-lg text-base font-bold">
                    المجموع الكلي: {grandTotal.toFixed(2)}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">ملاحظات</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ملاحظات إضافية (اختياري)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold px-6 py-2.5 rounded-lg text-sm"
                  >
                    {submitting ? 'جاري الحفظ...' : 'حفظ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLines([{ product_id: products[0]?.id ?? '', quantity: 1, price: Number(products[0]?.purchase_price ?? 0) }]);
                      setPaidAmount('0');
                      setNotes('');
                      setStatusMessage(null);
                    }}
                    className="bg-slate-500 hover:bg-slate-600 text-white font-semibold px-5 py-2.5 rounded-lg text-sm"
                  >
                    جديد
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className="bg-red-600 hover:bg-red-700 text-white font-semibold px-5 py-2.5 rounded-lg text-sm"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeTab === 'inventory' && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-blue-950">الأصناف والمخزون</h2>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث عن صنف..."
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-full sm:w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b">
                      <th className="p-2.5 text-right">#</th>
                      <th className="p-2.5 text-right">كود الصنف</th>
                      <th className="p-2.5 text-right">اسم الصنف</th>
                      <th className="p-2.5 text-right">الوحدة</th>
                      <th className="p-2.5 text-right">الكمية</th>
                      <th className="p-2.5 text-right">سعر الشراء</th>
                      <th className="p-2.5 text-right">سعر البيع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p, i) => (
                      <tr key={p.id} className="border-b">
                        <td className="p-2.5">{i + 1}</td>
                        <td className="p-2.5">{p.product_code || '—'}</td>
                        <td className="p-2.5 font-medium">{p.product_name}</td>
                        <td className="p-2.5">{p.unit || 'قطعة'}</td>
                        <td className="p-2.5">{Number(p.quantity ?? 0).toFixed(3)}</td>
                        <td className="p-2.5">{Number(p.purchase_price ?? 0).toFixed(2)}</td>
                        <td className="p-2.5">{Number(p.selling_price ?? 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={handleAddProduct} className="grid grid-cols-1 sm:grid-cols-6 gap-3 pt-2 border-t">
                <input
                  type="text"
                  value={newProdCode}
                  onChange={(e) => setNewProdCode(e.target.value)}
                  placeholder="كود الصنف"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="اسم الصنف"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  type="text"
                  value={newProdUnit}
                  onChange={(e) => setNewProdUnit(e.target.value)}
                  placeholder="الوحدة"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={newProdPurchasePrice}
                  onChange={(e) => setNewProdPurchasePrice(e.target.value)}
                  placeholder="سعر الشراء"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-4 py-2 rounded-lg text-sm"
                >
                  + إضافة
                </button>
              </form>
            </div>
          )}

          {activeTab === 'sales' && (
            <form
              onSubmit={handleSaveSale}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4 max-w-2xl"
            >
              <h2 className="text-xl font-bold text-blue-950">فاتورة مبيعات</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">العميل</label>
                  <select
                    value={saleCustomerId}
                    onChange={(e) => setSaleCustomerId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">الصنف</label>
                  <select
                    value={saleProductId}
                    onChange={(e) => {
                      setSaleProductId(e.target.value);
                      const p = products.find((x) => x.id === e.target.value);
                      if (p) setSalePrice(String(p.selling_price ?? 20));
                    }}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product_name} (متاح: {Number(p.quantity ?? 0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">الكمية</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={saleQty}
                    onChange={(e) => setSaleQty(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">سعر البيع</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">المدفوع نقداً</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salePaid}
                    onChange={(e) => setSalePaid(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">الخزينة</label>
                  <select
                    value={selectedCashId}
                    onChange={(e) => setSelectedCashId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">— بدون دفع نقدي —</option>
                    {cashAccounts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saleSubmitting}
                className="bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-semibold px-6 py-2.5 rounded-lg text-sm"
              >
                {saleSubmitting ? 'جاري التنفيذ...' : 'إصدار فاتورة البيع'}
              </button>
            </form>
          )}

          {(activeTab === 'customers' ||
            activeTab === 'suppliers' ||
            activeTab === 'cash' ||
            activeTab === 'accounting' ||
            activeTab === 'reports') && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h2 className="text-xl font-bold text-blue-950">
                {navItems.find((n) => n.key === activeTab)?.label}
              </h2>

              {activeTab === 'customers' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b">
                        <th className="p-2.5 text-right">العميل</th>
                        <th className="p-2.5 text-right">الهاتف</th>
                        <th className="p-2.5 text-right">الرصيد</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c.id} className="border-b">
                          <td className="p-2.5">{c.name}</td>
                          <td className="p-2.5">{c.phone || '—'}</td>
                          <td className="p-2.5">{Number(c.balance ?? 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'suppliers' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b">
                        <th className="p-2.5 text-right">المورد</th>
                        <th className="p-2.5 text-right">الهاتف</th>
                        <th className="p-2.5 text-right">الرصيد</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suppliers.map((s) => (
                        <tr key={s.id} className="border-b">
                          <td className="p-2.5">{s.name}</td>
                          <td className="p-2.5">{s.phone || '—'}</td>
                          <td className="p-2.5">{Number(s.balance ?? 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'cash' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b">
                        <th className="p-2.5 text-right">اسم الخزينة</th>
                        <th className="p-2.5 text-right">النوع</th>
                        <th className="p-2.5 text-right">الرصيد الافتتاحي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cashAccounts.map((c) => (
                        <tr key={c.id} className="border-b">
                          <td className="p-2.5">{c.name}</td>
                          <td className="p-2.5">{c.account_type || '—'}</td>
                          <td className="p-2.5">{Number(c.opening_balance ?? 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {(activeTab === 'accounting' || activeTab === 'reports') && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b">
                        <th className="p-2.5 text-right">رقم القيد</th>
                        <th className="p-2.5 text-right">التاريخ</th>
                        <th className="p-2.5 text-right">البيان</th>
                        <th className="p-2.5 text-right">الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {journalEntries.map((je) => (
                        <tr key={je.id} className="border-b">
                          <td className="p-2.5 font-semibold">{je.entry_number}</td>
                          <td className="p-2.5">{je.entry_date}</td>
                          <td className="p-2.5">{je.description || '—'}</td>
                          <td className="p-2.5">{je.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
