import { useState } from 'react';
import { BookOpen, Cpu, HelpCircle, X } from 'lucide-react';

interface AboutModalProps {
  onClose: () => void;
}

export default function AboutModal({ onClose }: AboutModalProps) {
  const [activeTab, setActiveTab] = useState<'guide' | 'howItWorks'>('guide');

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f0b1a]/82 p-2.5 sm:p-4">
      <div className="flex max-h-[94%] w-full max-w-2xl flex-col bg-[#231d36] p-3.5 sm:p-5 pixel-box">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-pixel text-base sm:text-lg font-bold text-white pixel-outline-sm">
                เกี่ยวกับเกม
              </h2>
              <p className="text-[11px] text-slate-300">
                คู่มือการเล่นและหลักการทำงานของระบบสร้างบีท
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเกี่ยวกับ"
            className="flex h-9 w-9 items-center justify-center bg-[#32294b] text-white pixel-btn cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2 Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`flex items-center justify-center gap-1.5 border-2 border-[#141020] py-2 text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'guide'
                ? 'bg-sky-400 text-[#141020]'
                : 'bg-[#161126] text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            คู่มือการเล่น
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('howItWorks')}
            className={`flex items-center justify-center gap-1.5 border-2 border-[#141020] py-2 text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'howItWorks'
                ? 'bg-purple-400 text-[#141020]'
                : 'bg-[#161126] text-slate-300 hover:text-white'
            }`}
          >
            <Cpu className="h-4 w-4" />
            หลักการทำงาน
          </button>
        </div>

        {/* Content */}
        <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-200">
          {activeTab === 'guide' ? (
            <>
              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-amber-300">
                  1. เลือกเพลงและความเร็ว
                </div>
                <p className="mt-1 text-slate-300">
                  ค้นหาเพลงจาก YouTube, เลือกเพลงตัวอย่างในเกม หรืออัปโหลดไฟล์เสียงจากเครื่อง (.mp3 / .wav / .ogg)
                  แล้วเลือกระดับความเร็ว <strong>ช้า / กลาง / เร็ว</strong> จากนั้นกดปุ่ม <strong>เริ่มวิ่ง!</strong>
                </p>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-emerald-300">
                  2. การควบคุมปุ่มกด (2K / 3K / 4K)
                </div>
                <ul className="mt-1.5 space-y-1 text-slate-300">
                  <li>• <strong>2 ปุ่ม (2K):</strong> ซ้าย <code>D / A / ←</code> · ขวา <code>K / L / →</code> (บนมือถือแตะซ้าย/ขวาของจอ)</li>
                  <li>• <strong>3 ปุ่ม (3K):</strong> ซ้าย <code>D / A / ←</code> · กลาง <code>Space / S / ↓</code> · ขวา <code>K / L / →</code></li>
                  <li>• <strong>4 ปุ่ม (4K):</strong> เรียง 4 เลนซ้ายไปขวา <code>D</code> · <code>F</code> · <code>J</code> · <code>K</code></li>
                  <li>• <strong>โน้ตยาว (Hold):</strong> กดค้างตามเส้นริบบิ้นให้สุดความยาวเพื่อสะสมแต้มและคอมโบต่อเนื่อง</li>
                </ul>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-purple-300">
                  3. แมพสนาม และ สลับ 5 แมพอัตโนมัติ
                </div>
                <p className="mt-1 text-slate-300">
                  เลือกวิ่งเฉพาะด่าน <strong>Bright Horizon</strong>, <strong>Desert Dunes</strong>, <strong>Ocean Breeze</strong>,{' '}
                  <strong>Deep Space</strong>, <strong>Heaven</strong> หรือใช้โหมดเริ่มต้น{' '}
                  <strong>สลับ 5 แมพอัตโนมัติ</strong> เพื่อเปลี่ยนบรรยากาศทุกช่วงจังหวะของเพลง
                </p>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-sky-300">
                  4. คอยน์ตามความยาก/ปุ่ม ร้านค้า และการตั้งค่า
                </div>
                <p className="mt-1 text-slate-300">
                  เล่นจบเพลงระดับ Rank C ขึ้นไป รับคอยน์ตามความยาก (<strong>EASY +2</strong> · <strong>NORMAL +3</strong> ·{' '}
                  <strong>HARD +5</strong> · <strong>EXTREME +7</strong>) บวกโบนัสโหมดปุ่ม (<strong>2K +0</strong> ·{' '}
                  <strong>3K +2</strong> · <strong>4K +4</strong> สูงสุด <strong>11 คอยน์/รอบ</strong>)
                  หากเสียงไม่ตรงสามารถกดพักเกม (ปุ่มหยุด / <code>Esc</code>) เพื่อปรับ <strong>Sync (ms)</strong>,{' '}
                  <strong>BPM</strong> หรือเปิด <strong>Lite Mode</strong> ได้ทันที
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-purple-300">
                  1. Beat Bot คำนวณจังหวะแบบ Deterministic
                </div>
                <p className="mt-1 text-slate-300">
                  ระบบวิเคราะห์จังหวะใช้สมการและอัลกอริทึมเชิงกำหนด (<strong>Non-AI Beat Bot</strong>) วางโน้ตลงบนเส้นเวลา
                  BPM, Time Signature และแบ่งช่วงเพลงออกเป็น <em>Intro / Verse / Build / Chorus / Bridge / Finale</em>{' '}
                  โดยไม่ส่งข้อมูลเสียงออกไปประมวลผลภายนอก
                </p>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-sky-300">
                  2. วิเคราะห์คลื่นเสียงจริงจากไฟล์ (Web Audio API)
                </div>
                <p className="mt-1 text-slate-300">
                  เมื่ออัปโหลดไฟล์เพลงจากเครื่อง เบราว์เซอร์จะถอดรหัส PCM ผ่าน <strong>Web Audio API</strong>{' '}
                  คำนวณค่าพลังงานเสียง (RMS) และตรวจจับจุดกระแทกของจังหวะ (Onset Detection) พร้อมประมาณค่า BPM
                  เพื่อวางโน้ตเดี่ยวและโน้ตลากยาวให้ตรงช่วงพีคของเพลง
                </p>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-emerald-300">
                  3. เอนจินถนน 2.5D Pixel และ Cache ประสิทธิภาพสูง
                </div>
                <p className="mt-1 text-slate-300">
                  ตัวเกมเรนเดอร์ถนน 2.5D แบบสไลซ์โค้งและพารัลแลกซ์บน <strong>HTML5 Canvas</strong>{' '}
                  โดยแคชฉากหลังของทั้ง 5 แมพ (รวมอวกาศและสวรรค์วิหารเมฆ) และสไปรต์บล็อกโน้ตไว้ในหน่วยความจำล่วงหน้า
                  เพื่อให้เฟรมเรตนิ่งและอ่านจังหวะได้ชัดเจน
                </p>
              </div>

              <div className="border-2 border-[#141020] bg-[#161126] p-3">
                <div className="font-pixel text-[11px] font-bold text-amber-300">
                  4. บันทึกข้อมูลบนเบราว์เซอร์ (LocalStorage)
                </div>
                <p className="mt-1 text-slate-300">
                  คอยน์ คะแนนสูงสุดของแต่ละเพลง สกินที่ปลดล็อก โหมดปุ่ม แมพที่เลือก และค่า Sync/Lite Mode
                  จะถูกเก็บไว้ใน <strong>LocalStorage</strong> บนอุปกรณ์ของคุณโดยตรง
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
