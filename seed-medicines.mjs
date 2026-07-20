import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const medicinesData = [
  // Antibiotics
  { name: 'Amoxicillin 500mg', genericName: 'Amoxicillin', dosage: '500mg', category: 'Antibiotic', manufacturer: 'GSK', barcode: '5000123000001' },
  { name: 'Azithromycin 250mg', genericName: 'Azithromycin', dosage: '250mg', category: 'Antibiotic', manufacturer: 'Pfizer', barcode: '5000123000002' },
  { name: 'Ciprofloxacin 500mg', genericName: 'Ciprofloxacin', dosage: '500mg', category: 'Antibiotic', manufacturer: 'Bayer', barcode: '5000123000003' },
  { name: 'Doxycycline 100mg', genericName: 'Doxycycline', dosage: '100mg', category: 'Antibiotic', manufacturer: 'Pfizer', barcode: '5000123000004' },
  { name: 'Metronidazole 400mg', genericName: 'Metronidazole', dosage: '400mg', category: 'Antibiotic', manufacturer: 'Abbott', barcode: '5000123000005' },
  
  // Pain Relief & Anti-inflammatory
  { name: 'Ibuprofen 200mg', genericName: 'Ibuprofen', dosage: '200mg', category: 'Pain Relief', manufacturer: 'Advil', barcode: '5000123000006' },
  { name: 'Paracetamol 500mg', genericName: 'Paracetamol', dosage: '500mg', category: 'Pain Relief', manufacturer: 'Tylenol', barcode: '5000123000007' },
  { name: 'Aspirin 100mg', genericName: 'Aspirin', dosage: '100mg', category: 'Pain Relief', manufacturer: 'Bayer', barcode: '5000123000008' },
  { name: 'Naproxen 250mg', genericName: 'Naproxen', dosage: '250mg', category: 'Pain Relief', manufacturer: 'Aleve', barcode: '5000123000009' },
  { name: 'Diclofenac 50mg', genericName: 'Diclofenac', dosage: '50mg', category: 'Pain Relief', manufacturer: 'Voltaren', barcode: '5000123000010' },
  
  // Cardiovascular
  { name: 'Lisinopril 10mg', genericName: 'Lisinopril', dosage: '10mg', category: 'Cardiovascular', manufacturer: 'Merck', barcode: '5000123000011' },
  { name: 'Amlodipine 5mg', genericName: 'Amlodipine', dosage: '5mg', category: 'Cardiovascular', manufacturer: 'Pfizer', barcode: '5000123000012' },
  { name: 'Metoprolol 50mg', genericName: 'Metoprolol', dosage: '50mg', category: 'Cardiovascular', manufacturer: 'AstraZeneca', barcode: '5000123000013' },
  { name: 'Atorvastatin 20mg', genericName: 'Atorvastatin', dosage: '20mg', category: 'Cardiovascular', manufacturer: 'Pfizer', barcode: '5000123000014' },
  { name: 'Warfarin 5mg', genericName: 'Warfarin', dosage: '5mg', category: 'Cardiovascular', manufacturer: 'Bristol-Myers', barcode: '5000123000015' },
  
  // Diabetes
  { name: 'Metformin 500mg', genericName: 'Metformin', dosage: '500mg', category: 'Diabetes', manufacturer: 'Merck', barcode: '5000123000016' },
  { name: 'Glipizide 5mg', genericName: 'Glipizide', dosage: '5mg', category: 'Diabetes', manufacturer: 'Pfizer', barcode: '5000123000017' },
  { name: 'Insulin Glargine 100U/mL', genericName: 'Insulin Glargine', dosage: '100U/mL', category: 'Diabetes', manufacturer: 'Sanofi', barcode: '5000123000018' },
  { name: 'Sitagliptin 100mg', genericName: 'Sitagliptin', dosage: '100mg', category: 'Diabetes', manufacturer: 'Merck', barcode: '5000123000019' },
  
  // Respiratory
  { name: 'Albuterol Inhaler 90mcg', genericName: 'Albuterol', dosage: '90mcg', category: 'Respiratory', manufacturer: 'GSK', barcode: '5000123000020' },
  { name: 'Fluticasone Inhaler 110mcg', genericName: 'Fluticasone', dosage: '110mcg', category: 'Respiratory', manufacturer: 'GSK', barcode: '5000123000021' },
  { name: 'Montelukast 10mg', genericName: 'Montelukast', dosage: '10mg', category: 'Respiratory', manufacturer: 'Merck', barcode: '5000123000022' },
  { name: 'Omeprazole 20mg', genericName: 'Omeprazole', dosage: '20mg', category: 'GI', manufacturer: 'AstraZeneca', barcode: '5000123000023' },
  
  // Thyroid
  { name: 'Levothyroxine 75mcg', genericName: 'Levothyroxine', dosage: '75mcg', category: 'Endocrine', manufacturer: 'Abbott', barcode: '5000123000024' },
  { name: 'Levothyroxine 100mcg', genericName: 'Levothyroxine', dosage: '100mcg', category: 'Endocrine', manufacturer: 'Abbott', barcode: '5000123000025' },
  
  // Antihistamines
  { name: 'Cetirizine 10mg', genericName: 'Cetirizine', dosage: '10mg', category: 'Allergy', manufacturer: 'UCB', barcode: '5000123000026' },
  { name: 'Loratadine 10mg', genericName: 'Loratadine', dosage: '10mg', category: 'Allergy', manufacturer: 'Schering-Plough', barcode: '5000123000027' },
  { name: 'Fexofenadine 180mg', genericName: 'Fexofenadine', dosage: '180mg', category: 'Allergy', manufacturer: 'Sanofi', barcode: '5000123000028' },
  
  // Antidepressants
  { name: 'Sertraline 50mg', genericName: 'Sertraline', dosage: '50mg', category: 'Psychiatric', manufacturer: 'Pfizer', barcode: '5000123000029' },
  { name: 'Fluoxetine 20mg', genericName: 'Fluoxetine', dosage: '20mg', category: 'Psychiatric', manufacturer: 'Eli Lilly', barcode: '5000123000030' },
  { name: 'Paroxetine 20mg', genericName: 'Paroxetine', dosage: '20mg', category: 'Psychiatric', manufacturer: 'GSK', barcode: '5000123000031' },
  
  // Vitamins & Supplements
  { name: 'Vitamin D3 1000IU', genericName: 'Vitamin D3', dosage: '1000IU', category: 'Vitamin', manufacturer: 'Nature Made', barcode: '5000123000032' },
  { name: 'Vitamin B12 1000mcg', genericName: 'Vitamin B12', dosage: '1000mcg', category: 'Vitamin', manufacturer: 'Merck', barcode: '5000123000033' },
  { name: 'Calcium Carbonate 500mg', genericName: 'Calcium Carbonate', dosage: '500mg', category: 'Mineral', manufacturer: 'Caltrate', barcode: '5000123000034' },
  { name: 'Iron Sulfate 325mg', genericName: 'Iron Sulfate', dosage: '325mg', category: 'Mineral', manufacturer: 'Ferrous', barcode: '5000123000035' },
  
  // Antiemetics
  { name: 'Ondansetron 4mg', genericName: 'Ondansetron', dosage: '4mg', category: 'GI', manufacturer: 'GSK', barcode: '5000123000036' },
  { name: 'Metoclopramide 10mg', genericName: 'Metoclopramide', dosage: '10mg', category: 'GI', manufacturer: 'Janssen', barcode: '5000123000037' },
  
  // Anticoagulants
  { name: 'Apixaban 5mg', genericName: 'Apixaban', dosage: '5mg', category: 'Cardiovascular', manufacturer: 'Bristol-Myers', barcode: '5000123000038' },
  { name: 'Dabigatran 110mg', genericName: 'Dabigatran', dosage: '110mg', category: 'Cardiovascular', manufacturer: 'Boehringer Ingelheim', barcode: '5000123000039' },
  
  // Antihistamine Topical
  { name: 'Hydrocortisone Cream 1%', genericName: 'Hydrocortisone', dosage: '1%', category: 'Topical', manufacturer: 'Dermacort', barcode: '5000123000040' },
  { name: 'Triamcinolone Cream 0.1%', genericName: 'Triamcinolone', dosage: '0.1%', category: 'Topical', manufacturer: 'Kenalog', barcode: '5000123000041' },
  
  // Anticonvulsants
  { name: 'Phenytoin 100mg', genericName: 'Phenytoin', dosage: '100mg', category: 'Neurological', manufacturer: 'Parke-Davis', barcode: '5000123000042' },
  { name: 'Valproic Acid 250mg', genericName: 'Valproic Acid', dosage: '250mg', category: 'Neurological', manufacturer: 'Abbott', barcode: '5000123000043' },
  { name: 'Levetiracetam 500mg', genericName: 'Levetiracetam', dosage: '500mg', category: 'Neurological', manufacturer: 'UCB', barcode: '5000123000044' },
  
  // Muscle Relaxants
  { name: 'Cyclobenzaprine 5mg', genericName: 'Cyclobenzaprine', dosage: '5mg', category: 'Musculoskeletal', manufacturer: 'Merck', barcode: '5000123000045' },
  { name: 'Baclofen 10mg', genericName: 'Baclofen', dosage: '10mg', category: 'Musculoskeletal', manufacturer: 'Novartis', barcode: '5000123000046' },
  
  // Antihistamine Injectable
  { name: 'Diphenhydramine 50mg/mL', genericName: 'Diphenhydramine', dosage: '50mg/mL', category: 'Allergy', manufacturer: 'Hospira', barcode: '5000123000047' },
  
  // Immunosuppressants
  { name: 'Prednisone 5mg', genericName: 'Prednisone', dosage: '5mg', category: 'Immunosuppressant', manufacturer: 'Rayos', barcode: '5000123000048' },
  { name: 'Dexamethasone 4mg', genericName: 'Dexamethasone', dosage: '4mg', category: 'Immunosuppressant', manufacturer: 'Merck', barcode: '5000123000049' },
  
  // Antivirals
  { name: 'Acyclovir 400mg', genericName: 'Acyclovir', dosage: '400mg', category: 'Antiviral', manufacturer: 'GSK', barcode: '5000123000050' },
  { name: 'Oseltamivir 75mg', genericName: 'Oseltamivir', dosage: '75mg', category: 'Antiviral', manufacturer: 'Roche', barcode: '5000123000051' },
  
  // Antifungals
  { name: 'Fluconazole 150mg', genericName: 'Fluconazole', dosage: '150mg', category: 'Antifungal', manufacturer: 'Pfizer', barcode: '5000123000052' },
  { name: 'Miconazole Cream 2%', genericName: 'Miconazole', dosage: '2%', category: 'Antifungal', manufacturer: 'Lotrimin', barcode: '5000123000053' },
  
  // Antiparasitics
  { name: 'Ivermectin 3mg', genericName: 'Ivermectin', dosage: '3mg', category: 'Antiparasitic', manufacturer: 'Merck', barcode: '5000123000054' },
  { name: 'Albendazole 400mg', genericName: 'Albendazole', dosage: '400mg', category: 'Antiparasitic', manufacturer: 'GSK', barcode: '5000123000055' },
  
  // Additional Common Medications
  { name: 'Ranitidine 150mg', genericName: 'Ranitidine', dosage: '150mg', category: 'GI', manufacturer: 'GSK', barcode: '5000123000056' },
  { name: 'Cimetidine 400mg', genericName: 'Cimetidine', dosage: '400mg', category: 'GI', manufacturer: 'GSK', barcode: '5000123000057' },
  { name: 'Loperamide 2mg', genericName: 'Loperamide', dosage: '2mg', category: 'GI', manufacturer: 'Imodium', barcode: '5000123000058' },
  { name: 'Bisacodyl 5mg', genericName: 'Bisacodyl', dosage: '5mg', category: 'GI', manufacturer: 'Dulcolax', barcode: '5000123000059' },
  { name: 'Docusate 100mg', genericName: 'Docusate', dosage: '100mg', category: 'GI', manufacturer: 'Colace', barcode: '5000123000060' },
  
  // Anticoagulants (continued)
  { name: 'Rivaroxaban 10mg', genericName: 'Rivaroxaban', dosage: '10mg', category: 'Cardiovascular', manufacturer: 'Janssen', barcode: '5000123000061' },
  { name: 'Enoxaparin 40mg/0.4mL', genericName: 'Enoxaparin', dosage: '40mg/0.4mL', category: 'Cardiovascular', manufacturer: 'Sanofi', barcode: '5000123000062' },
  
  // Antihypertensives (continued)
  { name: 'Hydrochlorothiazide 25mg', genericName: 'Hydrochlorothiazide', dosage: '25mg', category: 'Cardiovascular', manufacturer: 'Merck', barcode: '5000123000063' },
  { name: 'Valsartan 80mg', genericName: 'Valsartan', dosage: '80mg', category: 'Cardiovascular', manufacturer: 'Novartis', barcode: '5000123000064' },
  { name: 'Losartan 50mg', genericName: 'Losartan', dosage: '50mg', category: 'Cardiovascular', manufacturer: 'Merck', barcode: '5000123000065' },
  
  // Statins (continued)
  { name: 'Simvastatin 20mg', genericName: 'Simvastatin', dosage: '20mg', category: 'Cardiovascular', manufacturer: 'Merck', barcode: '5000123000066' },
  { name: 'Pravastatin 40mg', genericName: 'Pravastatin', dosage: '40mg', category: 'Cardiovascular', manufacturer: 'Bristol-Myers', barcode: '5000123000067' },
  { name: 'Rosuvastatin 10mg', genericName: 'Rosuvastatin', dosage: '10mg', category: 'Cardiovascular', manufacturer: 'AstraZeneca', barcode: '5000123000068' },
];

async function seedMedicines() {
  try {
    const connection = await mysql.createConnection(process.env.DATABASE_URL);
    
    console.log('🌱 Seeding medicines table...');
    
    for (const medicine of medicinesData) {
      try {
        await connection.execute(
          'INSERT INTO medicines (name, genericName, dosage, category, manufacturer, barcode) VALUES (?, ?, ?, ?, ?, ?)',
          [medicine.name, medicine.genericName, medicine.dosage, medicine.category, medicine.manufacturer, medicine.barcode]
        );
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
          console.log(`⏭️  Skipping duplicate: ${medicine.barcode}`);
        } else {
          throw error;
        }
      }
    }
    
    console.log(`✅ Successfully seeded ${medicinesData.length} medicines!`);
    
    await connection.end();
  } catch (error) {
    console.error('❌ Error seeding medicines:', error);
    process.exit(1);
  }
}

seedMedicines();
