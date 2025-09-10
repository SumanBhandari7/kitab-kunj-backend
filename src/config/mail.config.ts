// import { ForbiddenException } from '@nestjs/common';
// import * as nodemailer from 'nodemailer';

// const sendMail = (email, subject, msg) => {
//   try {
//     //send mail.message.
//     const transporter = nodemailer.createTransport({
//       service: 'gmail',
//       auth: {
//         user: process.env.MAIL_ID,
//         pass: process.env.MAIL_PASS,
//       },
//     });

//     const mailOptions = {
//       from: process.env.MAIL_ID,
//       to: email,
//       subject: subject,
//       html: msg,
//     };

//     // Send the email
//     transporter.sendMail(mailOptions, (error, info) => {
//       if (error) {
//         console.log(error);
//         throw new ForbiddenException(error.message);
//       } else {
//         console.log('Email sent: ' + info.response);
//       }
//     });
//   } catch (error) {
//     console.log(error);
//   }
// };

// export { sendMail };

import { ForbiddenException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

const sendMail = async (email: string, subject: string, msg: string) => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.MAIL_ID,   // Gmail address
        pass: process.env.MAIL_PASS, // App Password (16 chars)
      },
    });

    const mailOptions = {
      from: process.env.MAIL_ID,
      to: email,
      subject,
      html: msg,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.response);
    return info;
  } catch (error) {
    console.error('Mail send error:', error);
    throw new ForbiddenException(error.message);
  }
};

export { sendMail };

