require("dotenv").config({ path: __dirname + "/../.env" });
const mongoose = require("mongoose");
const Teacher = require("../models/Teacher");
const AttendanceCommand = require("../models/AttendanceCommand");

const idMapping = {
    "T001": "ACC-100001",
    "1371": "ACC-101371",
    "123": "ACC-100123",
    "1254": "ACC-101254",
    "1123": "ACC-101123",
    "1234": "ACC-101234",
    "مدیر": "ACC-100002",
    "ADMIN01": "ACC-900001",
    "TTEST99": "ACC-100099",
    "1370": "ACC-101370"
};

async function migrate() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB for Account ID migration...");

        const teachers = await Teacher.find({});
        console.log(`Found ${teachers.length} teachers.`);

        for (const teacher of teachers) {
            const oldId = teacher.teacherId;
            let newId = idMapping[oldId];

            if (!newId) {
                if (oldId && oldId.startsWith("ACC-")) {
                    console.log(`Skipping ${teacher.name} (${oldId}) - already has ACC- prefix.`);
                    continue;
                }
                const randomNum = Math.floor(100000 + Math.random() * 900000);
                newId = `ACC-${randomNum}`;
            }

            console.log(`Migrating "${teacher.name}" from "${oldId}" -> "${newId}"...`);

            // Update Teacher
            await Teacher.updateOne({ _id: teacher._id }, { $set: { teacherId: newId } });

            // Update any existing AttendanceCommands
            const cmdResult = await AttendanceCommand.updateMany(
                { teacherId: oldId },
                { $set: { teacherId: newId } }
            );

            console.log(`  Updated ${cmdResult.modifiedCount} attendance commands.`);
        }

        console.log("\nMigration completed successfully! Verifying updated teachers:");
        const updatedTeachers = await Teacher.find({}, "teacherId name email role");
        console.log(JSON.stringify(updatedTeachers, null, 2));

        await mongoose.disconnect();
        process.exit(0);

    } catch (error) {
        console.error("Migration error:", error);
        process.exit(1);
    }
}

migrate();
