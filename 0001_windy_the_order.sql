CREATE TABLE `activeLearningDataset` (
	`id` int AUTO_INCREMENT NOT NULL,
	`medicineId` int NOT NULL,
	`frameUrl` text NOT NULL,
	`ocrText` text,
	`userCorrection` text,
	`isUserCorrected` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `activeLearningDataset_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`medicineId` int NOT NULL,
	`batchNumber` varchar(100),
	`expiryDate` timestamp,
	`quantity` int NOT NULL DEFAULT 0,
	`lastUpdatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `inventory_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventoryHistory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`inventoryId` int NOT NULL,
	`scanId` int,
	`userId` int NOT NULL,
	`oldQuantity` int NOT NULL,
	`newQuantity` int NOT NULL,
	`changeReason` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventoryHistory_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `medicines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`genericName` varchar(255),
	`dosage` varchar(100),
	`category` varchar(100),
	`manufacturer` varchar(255),
	`barcode` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `medicines_id` PRIMARY KEY(`id`),
	CONSTRAINT `medicines_barcode_unique` UNIQUE(`barcode`)
);
--> statement-breakpoint
CREATE TABLE `scanItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`scanId` int NOT NULL,
	`medicineId` int,
	`quantity` int NOT NULL DEFAULT 1,
	`ocrText` text,
	`ocrConfidence` decimal(3,2),
	`fuzzyMatchConfidence` decimal(3,2),
	`geminiConfidence` decimal(3,2),
	`identificationMethod` varchar(50),
	`status` varchar(50) NOT NULL DEFAULT 'pending',
	`frameUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scanItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`scanType` varchar(50) NOT NULL DEFAULT 'audit',
	`status` varchar(50) NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `scans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `activeLearningDataset` ADD CONSTRAINT `activeLearningDataset_medicineId_medicines_id_fk` FOREIGN KEY (`medicineId`) REFERENCES `medicines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_medicineId_medicines_id_fk` FOREIGN KEY (`medicineId`) REFERENCES `medicines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory` ADD CONSTRAINT `inventory_lastUpdatedBy_users_id_fk` FOREIGN KEY (`lastUpdatedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventoryHistory` ADD CONSTRAINT `inventoryHistory_inventoryId_inventory_id_fk` FOREIGN KEY (`inventoryId`) REFERENCES `inventory`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventoryHistory` ADD CONSTRAINT `inventoryHistory_scanId_scans_id_fk` FOREIGN KEY (`scanId`) REFERENCES `scans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventoryHistory` ADD CONSTRAINT `inventoryHistory_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scanItems` ADD CONSTRAINT `scanItems_scanId_scans_id_fk` FOREIGN KEY (`scanId`) REFERENCES `scans`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scanItems` ADD CONSTRAINT `scanItems_medicineId_medicines_id_fk` FOREIGN KEY (`medicineId`) REFERENCES `medicines`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `scans` ADD CONSTRAINT `scans_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `dataset_medicine_idx` ON `activeLearningDataset` (`medicineId`);--> statement-breakpoint
CREATE INDEX `inventory_medicine_idx` ON `inventory` (`medicineId`);--> statement-breakpoint
CREATE INDEX `inventory_batch_idx` ON `inventory` (`batchNumber`);--> statement-breakpoint
CREATE INDEX `history_inventory_idx` ON `inventoryHistory` (`inventoryId`);--> statement-breakpoint
CREATE INDEX `history_scan_idx` ON `inventoryHistory` (`scanId`);--> statement-breakpoint
CREATE INDEX `medicine_name_idx` ON `medicines` (`name`);--> statement-breakpoint
CREATE INDEX `medicine_barcode_idx` ON `medicines` (`barcode`);--> statement-breakpoint
CREATE INDEX `medicine_category_idx` ON `medicines` (`category`);--> statement-breakpoint
CREATE INDEX `scanItems_scan_idx` ON `scanItems` (`scanId`);--> statement-breakpoint
CREATE INDEX `scanItems_medicine_idx` ON `scanItems` (`medicineId`);--> statement-breakpoint
CREATE INDEX `scan_user_idx` ON `scans` (`userId`);--> statement-breakpoint
CREATE INDEX `scan_created_at_idx` ON `scans` (`createdAt`);